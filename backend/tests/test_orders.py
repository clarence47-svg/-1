from copy import deepcopy

from fastapi.testclient import TestClient

from tests.test_contracts import create_contract, item_payload


def confirmed_contract(
    client: TestClient,
    headers: dict[str, str],
    payload: dict[str, object],
) -> dict[str, object]:
    data = deepcopy(payload)
    data["items"] = [item_payload(1, "300.00")]
    contract = create_contract(client, headers, data)
    response = client.post(
        f"/api/v1/contracts/{contract['id']}/confirm",
        headers=headers,
        json={"acknowledge_amount_mismatch": False},
    )
    assert response.status_code == 200
    return response.json()["data"]


def test_order_scope_and_detail_snapshot(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    employee_contract = confirmed_contract(
        client, auth_headers["employee"], contract_payload
    )
    other_payload = deepcopy(contract_payload)
    other_payload["contract_number"] = "EF-ORDER-OTHER"
    confirmed_contract(client, auth_headers["other"], other_payload)

    employee_orders = client.get(
        "/api/v1/orders", headers=auth_headers["employee"]
    ).json()["data"]
    assert employee_orders["total"] == 1
    admin_orders = client.get(
        "/api/v1/orders", headers=auth_headers["admin"]
    ).json()["data"]
    assert admin_orders["total"] == 2

    order_id = employee_contract["order"]["id"]
    detail = client.get(
        f"/api/v1/orders/{order_id}", headers=auth_headers["employee"]
    ).json()["data"]
    assert detail["contract_id"] == employee_contract["id"]
    assert detail["contract_number"] == employee_contract["contract_number"]
    assert detail["items"][0]["product_name"] == "光电产品1"
    assert detail["items"][0]["contract_item_id"]


def test_employee_cannot_view_other_order_and_no_manual_create_route(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    other_contract = confirmed_contract(client, auth_headers["other"], contract_payload)
    order_id = other_contract["order"]["id"]
    assert client.get(
        f"/api/v1/orders/{order_id}", headers=auth_headers["employee"]
    ).status_code == 404
    response = client.post(
        "/api/v1/orders",
        headers=auth_headers["admin"],
        json={"order_number": "MANUAL-NOT-ALLOWED"},
    )
    assert response.status_code == 405
    assert response.json()["code"] == "HTTP_405"
