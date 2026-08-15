import urllib.request

test_urls = [
    ("steel_const_1", "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1000&q=80"),
    ("steel_const_2", "https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&w=1000&q=80"),
    ("construction_1", "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1000&q=80"),
    ("building_site_1", "https://images.unsplash.com/photo-1541888946425-d0fbb186a5b7?auto=format&fit=crop&w=1000&q=80"),
    ("building_site_2", "https://images.unsplash.com/photo-1590069261209-f8e9b8642343?auto=format&fit=crop&w=1000&q=80"),
    ("clash_tech_1", "https://images.unsplash.com/photo-1581092334651-ddf26d9a09d0?auto=format&fit=crop&w=1000&q=80"),
    ("clash_tech_2", "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1000&q=80"),
    ("crane_site_1", "https://images.unsplash.com/photo-1541888946425-d0fbb186a5b7?auto=format&fit=crop&w=1000&q=80"),
    ("crane_site_2", "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=1000&q=80"),
    ("steel_beams", "https://images.unsplash.com/photo-1535732820275-9ebd999cda25?auto=format&fit=crop&w=1000&q=80"),
]

headers = {'User-Agent': 'Mozilla/5.0'}
for label, url in test_urls:
    try:
        req = urllib.request.Request(url, headers=headers)
        with urllib.request.urlopen(req) as resp:
            print(f"SUCCESS: {label} ({resp.status})")
    except Exception as e:
        print(f"FAILED: {label} -> {e}")
