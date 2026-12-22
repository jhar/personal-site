"""Client addresses, for rate limits."""

from ipaddress import ip_address


def client_key(ip: str) -> str:
    """What to count a client by: an IPv4 address, or an IPv6 /64.

    One IPv6 connection usually gets a whole /64 to itself, so counting single
    addresses would let anyone go around a limit by switching between them.
    """
    if ":" not in ip:
        return ip
    try:
        addr = ip_address(ip)
    except ValueError:
        return ip
    if addr.ipv4_mapped:
        return str(addr.ipv4_mapped)
    # The first 4 of 8 groups.
    return addr.exploded[:19] + "::/64"
