def test_measurements_need_login(client):
    assert client.get("/me/measurements").status_code == 401
    assert client.put("/me/measurements", json={"chest": 96}).status_code == 401


def test_get_before_save_is_404(client, make_headers):
    assert client.get("/me/measurements", headers=make_headers()).status_code == 404


def test_save_then_read(client, make_headers):
    headers = make_headers()
    saved = client.put("/me/measurements", headers=headers, json={"chest": 96, "waist": 84})
    assert saved.status_code == 200
    assert client.get("/me/measurements", headers=headers).json() == {
        "chest": 96.0,
        "waist": 84.0,
        "hip": None,
    }


def test_save_again_replaces_values(client, make_headers):
    headers = make_headers()
    client.put("/me/measurements", headers=headers, json={"chest": 96, "waist": 84})
    client.put("/me/measurements", headers=headers, json={"hip": 100})
    assert client.get("/me/measurements", headers=headers).json() == {
        "chest": None,
        "waist": None,
        "hip": 100.0,
    }


def test_out_of_range_and_empty_bodies_are_rejected(client, make_headers):
    headers = make_headers()
    assert client.put("/me/measurements", headers=headers, json={"chest": 9}).status_code == 422
    assert client.put("/me/measurements", headers=headers, json={"chest": 960}).status_code == 422
    assert client.put("/me/measurements", headers=headers, json={}).status_code == 422


def test_users_do_not_see_each_others_measurements(client, make_headers):
    ana = make_headers("ana@example.com")
    ben = make_headers("ben@example.com")
    client.put("/me/measurements", headers=ana, json={"chest": 96})
    assert client.get("/me/measurements", headers=ben).status_code == 404
