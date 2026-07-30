from copy import deepcopy

from fastapi.testclient import TestClient

from tests.test_contracts import create_contract, item_payload

PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"
PNG_BYTES = b"\x89PNG\r\n\x1a\n" + b"test-png-data"


def upload(
    client: TestClient,
    contract_id: int,
    headers: dict[str, str],
    filename: str,
    content: bytes,
    content_type: str,
) -> object:
    return client.post(
        f"/api/v1/contracts/{contract_id}/attachments",
        headers=headers,
        data={"attachment_type": "contract_original"},
        files={"file": (filename, content, content_type)},
    )


def test_pdf_and_png_upload_download_and_delete(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    pdf = upload(
        client,
        contract["id"],
        auth_headers["employee"],
        "contract.pdf",
        PDF_BYTES,
        "application/pdf",
    )
    png = upload(
        client,
        contract["id"],
        auth_headers["employee"],
        "drawing.png",
        PNG_BYTES,
        "image/png",
    )
    assert pdf.status_code == png.status_code == 200
    attachment = pdf.json()["data"]
    assert "storage_path" not in attachment
    assert len(attachment["sha256"]) == 64

    unauthenticated = client.get(
        f"/api/v1/contracts/{contract['id']}/attachments/{attachment['id']}/download"
    )
    assert unauthenticated.status_code == 401
    downloaded = client.get(
        f"/api/v1/contracts/{contract['id']}/attachments/{attachment['id']}/download",
        headers=auth_headers["employee"],
    )
    assert downloaded.status_code == 200
    assert downloaded.content == PDF_BYTES

    deleted = client.delete(
        f"/api/v1/contracts/{contract['id']}/attachments/{attachment['id']}",
        headers=auth_headers["employee"],
    )
    assert deleted.status_code == 200


def test_disallowed_mismatched_and_oversized_files_are_rejected(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["employee"], contract_payload)
    executable = upload(
        client,
        contract["id"],
        auth_headers["employee"],
        "payload.exe",
        b"MZ-executable",
        "application/octet-stream",
    )
    mismatch = upload(
        client,
        contract["id"],
        auth_headers["employee"],
        "fake.pdf",
        b"not a pdf",
        "application/pdf",
    )
    oversized = upload(
        client,
        contract["id"],
        auth_headers["employee"],
        "large.pdf",
        b"%PDF-" + b"x" * (1024 * 1024),
        "application/pdf",
    )
    assert executable.json()["code"] == "FILE_TYPE_NOT_ALLOWED"
    assert mismatch.json()["code"] == "FILE_TYPE_NOT_ALLOWED"
    assert oversized.status_code == 413
    assert oversized.json()["code"] == "FILE_TOO_LARGE"


def test_employee_cannot_download_other_users_attachment(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    contract = create_contract(client, auth_headers["other"], contract_payload)
    attachment = upload(
        client,
        contract["id"],
        auth_headers["other"],
        "contract.pdf",
        PDF_BYTES,
        "application/pdf",
    ).json()["data"]
    response = client.get(
        f"/api/v1/contracts/{contract['id']}/attachments/{attachment['id']}/download",
        headers=auth_headers["employee"],
    )
    assert response.status_code == 404


def test_employee_cannot_delete_confirmed_attachment(
    client: TestClient,
    users: dict[str, int],
    auth_headers: dict[str, dict[str, str]],
    contract_payload: dict[str, object],
) -> None:
    payload = deepcopy(contract_payload)
    payload["items"] = [item_payload(1, "300.00")]
    contract = create_contract(client, auth_headers["employee"], payload)
    attachment = upload(
        client,
        contract["id"],
        auth_headers["employee"],
        "contract.pdf",
        PDF_BYTES,
        "application/pdf",
    ).json()["data"]
    assert client.post(
        f"/api/v1/contracts/{contract['id']}/confirm",
        headers=auth_headers["employee"],
        json={"acknowledge_amount_mismatch": False},
    ).status_code == 200
    response = client.delete(
        f"/api/v1/contracts/{contract['id']}/attachments/{attachment['id']}",
        headers=auth_headers["employee"],
    )
    assert response.status_code == 409
    assert response.json()["code"] == "CONTRACT_NOT_EDITABLE"
