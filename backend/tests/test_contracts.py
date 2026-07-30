from copy import deepcopy

from fastapi.testclient import TestClient


def create_contract(
    client: TestClient,
    headers: dict[str, str],
    payload: dict[str, object],
) -> dict[str, object]:
    response = client.post("/api/v1/contracts", headers=headers, json=payload)
    assert response.status_code == 200, response.text
    return response.json()["data"]


def item_payload(sort_order: int, line_total: str = "150.00") -> dict[str, object]:
    return {
        "product_name": f"光电产品{sort_order}",
        "model": f"EF-{sort_order}",
        "specification": "测试规格",
        "quantity": "2.000",
        "untaxed_unit_price": "60.00",
        "taxed_unit_price": "75.00",
        "line_total": line_total,
        "sort_order": sort_order,
    }


def test_create_edit_and_delete_draft(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    assert contract["status"] == "draft"
    assert contract["created_by_id"] == users["employee"]

    updated = client.patch(
        f"/api/v1/contracts/{contract['id']}",
        headers=auth_headers["employee"],
        json={"customer_name": "修改后的客户"},
    )
    assert updated.status_code == 200
    assert updated.json()["data"]["customer_name"] == "修改后的客户"

    deleted = client.delete(
        f"/api/v1/contracts/{contract['id']}",
        headers=auth_headers["employee"],
    )
    assert deleted.status_code == 200
    assert client.get(
        f"/api/v1/contracts/{contract['id']}",
        headers=auth_headers["employee"],
    ).status_code == 404


def test_contract_number_is_case_insensitive_unique(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    create_contract(client, auth_headers["employee"], contract_payload)
    duplicate = deepcopy(contract_payload)
    duplicate["contract_number"] = "  ef-2026-001  "
    response = client.post(
        "/api/v1/contracts", headers=auth_headers["admin"], json=duplicate
    )
    assert response.status_code == 409
    assert response.json()["code"] == "CONTRACT_NUMBER_EXISTS"


def test_employee_scope_and_admin_global_scope(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    employee_contract = create_contract(
        client, auth_headers["employee"], contract_payload
    )
    other_payload = deepcopy(contract_payload)
    other_payload["contract_number"] = "EF-2026-OTHER"
    other_contract = create_contract(client, auth_headers["other"], other_payload)

    employee_list = client.get(
        "/api/v1/contracts", headers=auth_headers["employee"]
    ).json()["data"]
    assert employee_list["total"] == 1
    assert employee_list["items"][0]["id"] == employee_contract["id"]
    assert client.get(
        f"/api/v1/contracts/{other_contract['id']}",
        headers=auth_headers["employee"],
    ).status_code == 404

    admin_list = client.get(
        "/api/v1/contracts", headers=auth_headers["admin"]
    ).json()["data"]
    assert admin_list["total"] == 2


def test_multiple_items_totals_mismatch_and_sort_conflict(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    first = client.post(
        f"/api/v1/contracts/{contract['id']}/items",
        headers=auth_headers["employee"],
        json=item_payload(1, "100.10"),
    )
    second = client.post(
        f"/api/v1/contracts/{contract['id']}/items",
        headers=auth_headers["employee"],
        json=item_payload(2, "200.20"),
    )
    assert first.status_code == second.status_code == 200

    detail = client.get(
        f"/api/v1/contracts/{contract['id']}",
        headers=auth_headers["employee"],
    ).json()["data"]
    assert detail["items_total"] == "300.30"
    assert detail["contract_total"] == "300.00"
    assert detail["amount_mismatch"] is True

    conflict = client.post(
        f"/api/v1/contracts/{contract['id']}/items",
        headers=auth_headers["employee"],
        json=item_payload(2),
    )
    assert conflict.status_code == 409
    assert conflict.json()["code"] == "CONTRACT_ITEM_SORT_ORDER_EXISTS"


def test_invalid_quantity_and_negative_money_are_rejected(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    for bad_quantity in ("0", "-1"):
        payload = item_payload(1)
        payload["quantity"] = bad_quantity
        response = client.post(
            f"/api/v1/contracts/{contract['id']}/items",
            headers=auth_headers["employee"],
            json=payload,
        )
        assert response.status_code == 422
        assert response.json()["code"] == "VALIDATION_ERROR"


def test_item_update_delete_and_wrong_contract_item_rejected(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    first_contract = create_contract(client, auth_headers["employee"], contract_payload)
    second_payload = deepcopy(contract_payload)
    second_payload["contract_number"] = "EF-2026-002"
    second_contract = create_contract(client, auth_headers["employee"], second_payload)
    item = client.post(
        f"/api/v1/contracts/{first_contract['id']}/items",
        headers=auth_headers["employee"],
        json=item_payload(1),
    ).json()["data"]

    updated = client.patch(
        f"/api/v1/contracts/{first_contract['id']}/items/{item['id']}",
        headers=auth_headers["employee"],
        json={"line_total": "149.99"},
    )
    assert updated.status_code == 200
    assert updated.json()["data"]["line_total"] == "149.99"
    assert client.delete(
        f"/api/v1/contracts/{second_contract['id']}/items/{item['id']}",
        headers=auth_headers["employee"],
    ).status_code == 404
    assert client.delete(
        f"/api/v1/contracts/{first_contract['id']}/items/{item['id']}",
        headers=auth_headers["employee"],
    ).status_code == 200


def test_patch_rejects_null_required_fields(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    item = client.post(
        f"/api/v1/contracts/{contract['id']}/items",
        headers=auth_headers["employee"],
        json=item_payload(1),
    ).json()["data"]

    contract_response = client.patch(
        f"/api/v1/contracts/{contract['id']}",
        headers=auth_headers["employee"],
        json={"customer_name": None},
    )
    item_response = client.patch(
        f"/api/v1/contracts/{contract['id']}/items/{item['id']}",
        headers=auth_headers["employee"],
        json={"quantity": None},
    )
    assert contract_response.status_code == item_response.status_code == 422
    assert contract_response.json()["code"] == "VALIDATION_ERROR"
    assert item_response.json()["code"] == "VALIDATION_ERROR"


def test_contract_without_items_cannot_be_confirmed(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    response = client.post(
        f"/api/v1/contracts/{contract['id']}/confirm",
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": False},
    )
    assert response.status_code == 409
    assert response.json()["code"] == "CONTRACT_HAS_NO_ITEMS"


def test_amount_mismatch_requires_acknowledgement_then_generates_snapshot(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    for sort_order, total in ((1, "100.00"), (2, "100.00")):
        assert client.post(
            f"/api/v1/contracts/{contract['id']}/items",
            headers=auth_headers["employee"],
            json=item_payload(sort_order, total),
        ).status_code == 200

    rejected = client.post(
        f"/api/v1/contracts/{contract['id']}/confirm",
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": False},
    )
    assert rejected.status_code == 409
    assert rejected.json()["code"] == "CONTRACT_AMOUNT_MISMATCH"

    confirmed = client.post(
        f"/api/v1/contracts/{contract['id']}/confirm",
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": True},
    )
    assert confirmed.status_code == 200
    data = confirmed.json()["data"]
    assert data["status"] == "confirmed"
    assert data["order"]["order_number"] == contract_payload["contract_number"]

    order = client.get(
        f"/api/v1/orders/{data['order']['id']}",
        headers=auth_headers["employee"],
    ).json()["data"]
    assert len(order["items"]) == 2
    assert [item["line_total"] for item in order["items"]] == ["100.00", "100.00"]


def test_confirmation_preserves_long_specification_snapshot(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    payload = deepcopy(contract_payload)
    item = item_payload(1, "300.00")
    item["specification"] = "S" * 5000
    payload["items"] = [item]
    contract = create_contract(client, auth_headers["employee"], payload)

    confirmed = client.post(
        f"/api/v1/contracts/{contract['id']}/confirm",
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": False},
    ).json()["data"]
    order = client.get(
        f"/api/v1/orders/{confirmed['order']['id']}",
        headers=auth_headers["employee"],
    ).json()["data"]
    assert order["items"][0]["specification"] == item["specification"]


def test_confirmed_contract_cannot_change_delete_or_confirm_again(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    payload = deepcopy(contract_payload)
    payload["items"] = [item_payload(1, "300.00")]
    contract = create_contract(client, auth_headers["employee"], payload)
    confirm_path = f"/api/v1/contracts/{contract['id']}/confirm"
    assert client.post(
        confirm_path,
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": False},
    ).status_code == 200

    assert client.patch(
        f"/api/v1/contracts/{contract['id']}",
        headers=auth_headers["employee"],
        json={"customer_name": "禁止修改"},
    ).status_code == 409
    assert client.delete(
        f"/api/v1/contracts/{contract['id']}",
        headers=auth_headers["employee"],
    ).status_code == 409
    repeated = client.post(
        confirm_path,
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": False},
    )
    assert repeated.status_code == 409
    assert repeated.json()["code"] == "CONTRACT_ALREADY_CONFIRMED"
    assert client.get(
        "/api/v1/orders", headers=auth_headers["employee"]
    ).json()["data"]["total"] == 1


def test_only_admin_can_cancel_and_order_is_cancelled(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    payload = deepcopy(contract_payload)
    payload["items"] = [item_payload(1, "300.00")]
    contract = create_contract(client, auth_headers["employee"], payload)
    confirmed = client.post(
        f"/api/v1/contracts/{contract['id']}/confirm",
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": False},
    ).json()["data"]

    employee_cancel = client.post(
        f"/api/v1/contracts/{contract['id']}/cancel",
        headers=auth_headers["employee"],
        json={"reason": "员工无权取消"},
    )
    assert employee_cancel.status_code == 403

    admin_cancel = client.post(
        f"/api/v1/contracts/{contract['id']}/cancel",
        headers=auth_headers["admin"],
        json={"reason": "管理员取消测试"},
    )
    assert admin_cancel.status_code == 200
    assert admin_cancel.json()["data"]["status"] == "cancelled"
    order = client.get(
        f"/api/v1/orders/{confirmed['order']['id']}",
        headers=auth_headers["admin"],
    )
    assert order.json()["data"]["status"] == "cancelled"
