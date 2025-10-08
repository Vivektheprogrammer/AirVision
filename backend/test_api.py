import os
import certifi
import requests
import xml.etree.ElementTree as ET

# Force Requests to use certifi's CA bundle
os.environ["SSL_CERT_FILE"] = certifi.where()
os.environ["REQUESTS_CA_BUNDLE"] = certifi.where()

API_URL = "https://api.data.gov.in/resource/3b01bcb8-0b14-4abf-b6f2-c1bfd384ba69"
API_KEY = "579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b"

params = {
    "api-key": API_KEY,
    "format": "xml",
    "filters[country]": "India",
    "filters[state]": "Karnataka",
    "filters[city]": "Bengaluru",
    "filters[pollutant_id]": "PM2.5",
    "limit": 100
}

response = requests.get(API_URL, params=params)
root = ET.fromstring(response.content)

for item in root.findall(".//records/item"):
    station = item.find("station").text
    avg_value = item.find("avg_value").text
    last_update = item.find("last_update").text
    print(f"{station}: {avg_value} µg/m³ ({last_update})")
