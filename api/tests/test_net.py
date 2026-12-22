from site_api.net import client_key


def test_ipv4_counts_alone_and_ipv6_by_its_64():
    assert client_key("1.2.3.4") == "1.2.3.4"
    assert client_key("2001:db8::1") == client_key("2001:db8:0:0:9:8:7:6")
    assert client_key("2001:db8::1") != client_key("2001:db8:0:1::1")
    assert client_key("::ffff:1.2.3.4") == "1.2.3.4"
    assert client_key("unknown") == "unknown"
    assert client_key("junk:") == "junk:"
