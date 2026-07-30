from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.modules.auth.dependencies import CurrentUser
from app.modules.contracts.models import Contract
from app.modules.contracts.schemas import (
    AttachmentResponse,
    AttachmentType,
    ContractCancelRequest,
    ContractConfirmRequest,
    ContractCreate,
    ContractDetailResponse,
    ContractItemCreate,
    ContractItemPatch,
    ContractItemResponse,
    ContractPatch,
    ContractResponse,
    OrderSummaryResponse,
)
from app.modules.contracts.service import (
    add_attachment_record,
    add_item,
    amount_mismatch,
    cancel_contract,
    confirm_contract,
    create_contract,
    delete_attachment,
    delete_contract,
    delete_item,
    get_attachment,
    get_contract,
    get_item,
    items_total,
    list_contracts,
    require_draft,
    update_contract,
    update_item,
)
from app.modules.contracts.storage import LocalStorage, get_storage

router = APIRouter(prefix="/contracts", tags=["contracts"])


def contract_detail(contract: Contract) -> ContractDetailResponse:
    base = ContractResponse.model_validate(contract).model_dump()
    return ContractDetailResponse(
        **base,
        items=[ContractItemResponse.model_validate(item) for item in contract.items],
        attachments=[
            AttachmentResponse.model_validate(item) for item in contract.attachments
        ],
        items_total=items_total(contract),
        amount_mismatch=amount_mismatch(contract),
        order=(
            OrderSummaryResponse.model_validate(contract.order)
            if contract.order is not None
            else None
        ),
    )


@router.post("")
def create_contract_endpoint(
    payload: ContractCreate,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    contract = create_contract(db, payload, current_user)
    return {"success": True, "data": contract_detail(contract)}


@router.get("")
def list_contracts_endpoint(
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    contract_number: str | None = None,
    customer_name: str | None = None,
    status: Literal["draft", "confirmed", "cancelled"] | None = None,
    signing_status: Literal["single_signed", "double_signed", "unknown"]
    | None = None,
    payment_method: Literal[
        "prepaid", "cash_on_delivery", "monthly_30", "monthly_60", "other"
    ]
    | None = None,
    created_from: datetime | None = None,
    created_to: datetime | None = None,
    sort: Literal[
        "created_at",
        "-created_at",
        "contract_number",
        "-contract_number",
        "contract_total",
        "-contract_total",
    ] = "-created_at",
) -> dict[str, object]:
    contracts, total = list_contracts(
        db,
        current_user,
        page=page,
        page_size=page_size,
        contract_number=contract_number,
        customer_name=customer_name,
        status=status,
        signing_status=signing_status,
        payment_method=payment_method,
        created_from=created_from,
        created_to=created_to,
        sort=sort,
    )
    return {
        "success": True,
        "data": {
            "items": [ContractResponse.model_validate(item) for item in contracts],
            "page": page,
            "page_size": page_size,
            "total": total,
        },
    }


@router.get("/{contract_id}")
def get_contract_endpoint(
    contract_id: int,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    return {
        "success": True,
        "data": contract_detail(get_contract(db, contract_id, current_user)),
    }


@router.patch("/{contract_id}")
def update_contract_endpoint(
    contract_id: int,
    payload: ContractPatch,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    contract = update_contract(db, contract, payload, current_user)
    return {"success": True, "data": contract_detail(contract)}


@router.delete("/{contract_id}")
def delete_contract_endpoint(
    contract_id: int,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    storage: Annotated[LocalStorage, Depends(get_storage)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    delete_contract(db, contract, storage)
    return {"success": True, "data": {"message": "合同草稿已删除"}}


@router.post("/{contract_id}/confirm")
def confirm_contract_endpoint(
    contract_id: int,
    payload: ContractConfirmRequest,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    confirm_contract(db, contract, payload.acknowledge_amount_mismatch)
    contract = get_contract(db, contract_id, current_user)
    return {"success": True, "data": contract_detail(contract)}


@router.post("/{contract_id}/cancel")
def cancel_contract_endpoint(
    contract_id: int,
    payload: ContractCancelRequest,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    cancel_contract(db, contract, payload.reason, current_user)
    contract = get_contract(db, contract_id, current_user)
    return {"success": True, "data": contract_detail(contract)}


@router.post("/{contract_id}/items")
def add_item_endpoint(
    contract_id: int,
    payload: ContractItemCreate,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    item = add_item(db, contract, payload)
    return {"success": True, "data": ContractItemResponse.model_validate(item)}


@router.patch("/{contract_id}/items/{item_id}")
def update_item_endpoint(
    contract_id: int,
    item_id: int,
    payload: ContractItemPatch,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    item = update_item(db, contract, get_item(contract, item_id), payload)
    return {"success": True, "data": ContractItemResponse.model_validate(item)}


@router.delete("/{contract_id}/items/{item_id}")
def delete_item_endpoint(
    contract_id: int,
    item_id: int,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    delete_item(db, contract, get_item(contract, item_id))
    return {"success": True, "data": {"message": "产品明细已删除"}}


@router.post("/{contract_id}/attachments")
async def upload_attachment_endpoint(
    contract_id: int,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    storage: Annotated[LocalStorage, Depends(get_storage)],
    attachment_type: Annotated[AttachmentType, Form()],
    file: Annotated[UploadFile, File()],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    require_draft(contract)
    stored = await storage.save_upload(contract.id, file)
    attachment = add_attachment_record(
        db, contract, current_user, attachment_type, stored, storage
    )
    return {"success": True, "data": AttachmentResponse.model_validate(attachment)}


@router.get("/{contract_id}/attachments/{attachment_id}/download")
def download_attachment_endpoint(
    contract_id: int,
    attachment_id: int,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    storage: Annotated[LocalStorage, Depends(get_storage)],
) -> FileResponse:
    contract = get_contract(db, contract_id, current_user)
    attachment = get_attachment(contract, attachment_id)
    path = storage.resolve(attachment.storage_path)
    return FileResponse(
        path,
        media_type=attachment.content_type,
        filename=attachment.original_filename,
    )


@router.delete("/{contract_id}/attachments/{attachment_id}")
def delete_attachment_endpoint(
    contract_id: int,
    attachment_id: int,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    storage: Annotated[LocalStorage, Depends(get_storage)],
) -> dict[str, object]:
    contract = get_contract(db, contract_id, current_user)
    attachment = get_attachment(contract, attachment_id)
    delete_attachment(db, contract, attachment, current_user, storage)
    return {"success": True, "data": {"message": "附件已删除"}}
