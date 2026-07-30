from __future__ import annotations

from datetime import UTC, datetime
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import AppException
from app.modules.contracts.models import Contract, ContractAttachment, ContractItem
from app.modules.contracts.schemas import (
    ContractCreate,
    ContractItemCreate,
    ContractItemPatch,
    ContractPatch,
)
from app.modules.contracts.storage import LocalStorage, StoredFile
from app.modules.orders.models import Order, OrderItem
from app.modules.users.models import User

ZERO = Decimal("0.00")


def items_total(contract: Contract) -> Decimal:
    return sum((item.line_total for item in contract.items), ZERO).quantize(
        Decimal("0.01")
    )


def amount_mismatch(contract: Contract) -> bool:
    return items_total(contract) != contract.contract_total.quantize(Decimal("0.01"))


def _contract_not_found() -> AppException:
    return AppException(
        status_code=404,
        code="CONTRACT_NOT_FOUND",
        message="合同不存在",
    )


def get_contract(db: Session, contract_id: int, user: User) -> Contract:
    statement = (
        select(Contract)
        .execution_options(populate_existing=True)
        .options(
            selectinload(Contract.items),
            selectinload(Contract.attachments),
            selectinload(Contract.order),
        )
        .where(Contract.id == contract_id)
    )
    if user.user_type != "system_admin":
        statement = statement.where(Contract.created_by_id == user.id)
    contract = db.scalar(statement)
    if contract is None:
        raise _contract_not_found()
    return contract


def require_draft(contract: Contract) -> None:
    if contract.status != "draft":
        raise AppException(
            status_code=409,
            code="CONTRACT_NOT_EDITABLE",
            message="仅草稿合同允许修改",
        )


def _ensure_contract_number_available(
    db: Session, contract_number: str, *, exclude_id: int | None = None
) -> None:
    statement = select(Contract.id).where(
        func.lower(Contract.contract_number) == contract_number.lower()
    )
    if exclude_id is not None:
        statement = statement.where(Contract.id != exclude_id)
    if db.scalar(statement) is not None:
        raise AppException(
            status_code=409,
            code="CONTRACT_NUMBER_EXISTS",
            message="合同编号已存在",
        )


def _commit_contract(db: Session, conflict_code: str = "CONTRACT_NUMBER_EXISTS") -> None:
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise AppException(
            status_code=409,
            code=conflict_code,
            message="唯一字段发生冲突",
        ) from exc
    except Exception:
        db.rollback()
        raise


def create_contract(db: Session, payload: ContractCreate, user: User) -> Contract:
    _ensure_contract_number_available(db, payload.contract_number)
    sort_orders = [item.sort_order for item in payload.items]
    if len(sort_orders) != len(set(sort_orders)):
        raise AppException(
            status_code=409,
            code="CONTRACT_ITEM_SORT_ORDER_EXISTS",
            message="同一合同中的产品排序号不能重复",
        )

    contract = Contract(
        contract_number=payload.contract_number,
        customer_name=payload.customer_name,
        signing_status=payload.signing_status,
        payment_method=payload.payment_method,
        contract_total=payload.contract_total,
        status="draft",
        created_by_id=user.id,
        updated_by_id=user.id,
        items=[ContractItem(**item.model_dump()) for item in payload.items],
    )
    db.add(contract)
    _commit_contract(db)
    db.refresh(contract)
    return get_contract(db, contract.id, user)


def list_contracts(
    db: Session,
    user: User,
    *,
    page: int,
    page_size: int,
    contract_number: str | None,
    customer_name: str | None,
    status: str | None,
    signing_status: str | None,
    payment_method: str | None,
    created_from: datetime | None,
    created_to: datetime | None,
    sort: str,
) -> tuple[list[Contract], int]:
    statement = select(Contract)
    if user.user_type != "system_admin":
        statement = statement.where(Contract.created_by_id == user.id)
    if contract_number:
        statement = statement.where(Contract.contract_number.ilike(f"%{contract_number}%"))
    if customer_name:
        statement = statement.where(Contract.customer_name.ilike(f"%{customer_name}%"))
    if status:
        statement = statement.where(Contract.status == status)
    if signing_status:
        statement = statement.where(Contract.signing_status == signing_status)
    if payment_method:
        statement = statement.where(Contract.payment_method == payment_method)
    if created_from:
        statement = statement.where(Contract.created_at >= created_from)
    if created_to:
        statement = statement.where(Contract.created_at <= created_to)

    total = db.scalar(select(func.count()).select_from(statement.subquery())) or 0
    sort_fields = {
        "created_at": Contract.created_at.asc(),
        "-created_at": Contract.created_at.desc(),
        "contract_number": Contract.contract_number.asc(),
        "-contract_number": Contract.contract_number.desc(),
        "contract_total": Contract.contract_total.asc(),
        "-contract_total": Contract.contract_total.desc(),
    }
    statement = statement.order_by(sort_fields[sort], Contract.id.desc())
    statement = statement.offset((page - 1) * page_size).limit(page_size)
    return list(db.scalars(statement).all()), total


def update_contract(
    db: Session, contract: Contract, payload: ContractPatch, user: User
) -> Contract:
    require_draft(contract)
    changes = payload.model_dump(exclude_unset=True)
    if "contract_number" in changes:
        _ensure_contract_number_available(
            db, changes["contract_number"], exclude_id=contract.id
        )
    for field, value in changes.items():
        setattr(contract, field, value)
    contract.updated_by_id = user.id
    _commit_contract(db)
    return get_contract(db, contract.id, user)


def delete_contract(
    db: Session, contract: Contract, storage: LocalStorage
) -> None:
    require_draft(contract)
    for attachment in contract.attachments:
        storage.delete(attachment.storage_path)
    try:
        db.delete(contract)
        db.commit()
    except Exception:
        db.rollback()
        raise


def _ensure_sort_order_available(
    db: Session,
    contract_id: int,
    sort_order: int,
    *,
    exclude_id: int | None = None,
) -> None:
    statement = select(ContractItem.id).where(
        ContractItem.contract_id == contract_id,
        ContractItem.sort_order == sort_order,
    )
    if exclude_id is not None:
        statement = statement.where(ContractItem.id != exclude_id)
    if db.scalar(statement) is not None:
        raise AppException(
            status_code=409,
            code="CONTRACT_ITEM_SORT_ORDER_EXISTS",
            message="同一合同中的产品排序号不能重复",
        )


def add_item(
    db: Session, contract: Contract, payload: ContractItemCreate
) -> ContractItem:
    require_draft(contract)
    _ensure_sort_order_available(db, contract.id, payload.sort_order)
    item = ContractItem(contract_id=contract.id, **payload.model_dump())
    db.add(item)
    _commit_contract(db, "CONTRACT_ITEM_SORT_ORDER_EXISTS")
    db.refresh(item)
    return item


def get_item(contract: Contract, item_id: int) -> ContractItem:
    item = next((item for item in contract.items if item.id == item_id), None)
    if item is None:
        raise AppException(
            status_code=404,
            code="CONTRACT_ITEM_NOT_FOUND",
            message="合同产品明细不存在",
        )
    return item


def update_item(
    db: Session,
    contract: Contract,
    item: ContractItem,
    payload: ContractItemPatch,
) -> ContractItem:
    require_draft(contract)
    changes = payload.model_dump(exclude_unset=True)
    if "sort_order" in changes:
        _ensure_sort_order_available(
            db, contract.id, changes["sort_order"], exclude_id=item.id
        )
    for field, value in changes.items():
        setattr(item, field, value)
    _commit_contract(db, "CONTRACT_ITEM_SORT_ORDER_EXISTS")
    db.refresh(item)
    return item


def delete_item(db: Session, contract: Contract, item: ContractItem) -> None:
    require_draft(contract)
    try:
        db.delete(item)
        db.commit()
    except Exception:
        db.rollback()
        raise


def add_attachment_record(
    db: Session,
    contract: Contract,
    user: User,
    attachment_type: str,
    stored: StoredFile,
    storage: LocalStorage,
) -> ContractAttachment:
    require_draft(contract)
    attachment = ContractAttachment(
        contract_id=contract.id,
        attachment_type=attachment_type,
        uploaded_by_id=user.id,
        **stored.__dict__,
    )
    db.add(attachment)
    try:
        db.commit()
    except Exception:
        db.rollback()
        storage.delete(stored.storage_path)
        raise
    db.refresh(attachment)
    return attachment


def get_attachment(contract: Contract, attachment_id: int) -> ContractAttachment:
    attachment = next(
        (item for item in contract.attachments if item.id == attachment_id), None
    )
    if attachment is None:
        raise AppException(
            status_code=404,
            code="ATTACHMENT_NOT_FOUND",
            message="附件不存在",
        )
    return attachment


def delete_attachment(
    db: Session,
    contract: Contract,
    attachment: ContractAttachment,
    user: User,
    storage: LocalStorage,
) -> None:
    if contract.status == "cancelled" or (
        contract.status == "confirmed" and user.user_type != "system_admin"
    ):
        raise AppException(
            status_code=409,
            code="CONTRACT_NOT_EDITABLE",
            message="当前合同状态不允许删除附件",
        )
    storage.delete(attachment.storage_path)
    try:
        db.delete(attachment)
        db.commit()
    except Exception:
        db.rollback()
        raise


def confirm_contract(
    db: Session, contract: Contract, acknowledge_amount_mismatch: bool
) -> Order:
    if contract.status == "confirmed":
        raise AppException(
            status_code=409,
            code="CONTRACT_ALREADY_CONFIRMED",
            message="合同已经确认",
        )
    require_draft(contract)
    if not contract.items:
        raise AppException(
            status_code=409,
            code="CONTRACT_HAS_NO_ITEMS",
            message="合同至少需要一条产品明细",
        )
    if amount_mismatch(contract) and not acknowledge_amount_mismatch:
        raise AppException(
            status_code=409,
            code="CONTRACT_AMOUNT_MISMATCH",
            message="合同总金额与产品明细合计不一致",
        )

    now = datetime.now(UTC)
    order = Order(
        order_number=contract.contract_number,
        contract_id=contract.id,
        customer_name=contract.customer_name,
        payment_method=contract.payment_method,
        contract_total=contract.contract_total,
        status="active",
        created_by_id=contract.created_by_id,
        items=[
            OrderItem(
                contract_item_id=item.id,
                product_name=item.product_name,
                model=item.model,
                specification=item.specification,
                ordered_quantity=item.quantity,
                untaxed_unit_price=item.untaxed_unit_price,
                taxed_unit_price=item.taxed_unit_price,
                line_total=item.line_total,
                sort_order=item.sort_order,
            )
            for item in contract.items
        ],
    )
    contract.status = "confirmed"
    contract.confirmed_at = now
    db.add(order)
    _commit_contract(db, "CONTRACT_ALREADY_CONFIRMED")
    db.refresh(order)
    return order


def cancel_contract(db: Session, contract: Contract, reason: str, user: User) -> Order:
    if user.user_type != "system_admin":
        raise AppException(
            status_code=403,
            code="CONTRACT_ACCESS_DENIED",
            message="仅系统管理员可以取消合同",
        )
    if contract.status != "confirmed" or contract.order is None:
        raise AppException(
            status_code=409,
            code="CONTRACT_NOT_EDITABLE",
            message="仅已确认合同可以取消",
        )
    contract.status = "cancelled"
    contract.cancelled_at = datetime.now(UTC)
    contract.cancellation_reason = reason
    contract.updated_by_id = user.id
    contract.order.status = "cancelled"
    try:
        db.commit()
    except Exception:
        db.rollback()
        raise
    return contract.order
