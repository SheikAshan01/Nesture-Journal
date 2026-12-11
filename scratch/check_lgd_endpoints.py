import httpx, re

with httpx.Client(timeout=15.0, follow_redirects=True) as client:
    r = client.get("https://ramseraph.github.io/opendata/lgd/")
    print("ramseraph page:", r.status_code, len(r.text))
    if r.status_code == 200:
        print("  links:", re.findall(r'href=["\']([^"\']+)["\']', r.text)[:30])

    r2 = client.get("https://lgdirectory.gov.in/downloadDirectory.do")
    print("lgd download page:", r2.status_code)
    apis = re.findall(r'["\']([a-zA-Z0-9_/.-]*(?:district|state|lgd|dwr|ajax|get)[a-zA-Z0-9_/.-]*\.do[^"\']*)["\']', r2.text, re.I)
    print("  .do endpoints:", sorted(set(apis))[:25])
    has_captcha = "captcha" in r2.text.lower()
    print("  has_captcha_on_downloadDirectory:", has_captcha)
