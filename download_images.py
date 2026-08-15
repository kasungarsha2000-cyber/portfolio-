import os
import urllib.request
from PIL import Image

IMAGE_MAP = {
    # Services (Distinct high-quality photos matching each service)
    "service-structural-design": "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1000&q=80",  # Blueprint drawings & hardhat
    "service-eurocode-design": "https://images.unsplash.com/photo-1589939705384-5185137a7f0f?auto=format&fit=crop&w=1000&q=80",     # European construction site crane & structure
    "service-australian-standards": "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=1000&q=80",# Modern high-rise tower framing
    "service-bim-structural": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1000&q=80",      # Structural steel frame erection
    "service-bim-architectural": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",   # Architectural building model facade
    "service-bim-mep": "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1000&q=80",           # HVAC industrial ductwork & pipes
    "service-clash-detection": "https://images.unsplash.com/photo-1581092334651-ddf26d9a09d0?auto=format&fit=crop&w=1000&q=80",   # Technical inspection computer display
    "service-bim-coordination": "https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1000&q=80",  # Engineering team reviewing digital plans
    "service-custom-inquiry": "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1000&q=80",     # Engineer at office workspace

    # Blog Posts (Distinct high-quality photos matching each specific blog topic)
    "blog-rc-beam-slab-design": "https://images.unsplash.com/photo-1590069261209-f8e9b8642343?auto=format&fit=crop&w=1000&q=80",   # RC slab rebar placement
    "blog-steel-connection-design": "https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=1000&q=80",# Heavy structural steel connection
    "blog-shallow-foundation-design": "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=1000&q=80",# Foundation trench excavation & rebar
    "blog-retaining-wall-design": "https://images.unsplash.com/photo-1584467735815-f778f274e296?auto=format&fit=crop&w=1000&q=80",   # Massive concrete earth retaining wall
    "blog-wind-load-calculation": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1000&q=80",   # High-rise skyscraper in wind & sky
    "blog-seismic-design": "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1000&q=80",          # Seismic steel X-bracing facade frame
    "blog-mep-coordination": "https://images.unsplash.com/photo-1621905252507-b35492cc74b4?auto=format&fit=crop&w=1000&q=80",      # MEP ceiling void HVAC ducts & pipes
    "blog-scan-to-bim": "https://images.unsplash.com/photo-1581092334651-ddf26d9a09d0?auto=format&fit=crop&w=1000&q=80",           # Laser scanning & survey technology
    "blog-lod-levels": "https://images.unsplash.com/photo-1581094794329-c8112a89af12?auto=format&fit=crop&w=1000&q=80",              # Detailed 3D CAD element design model
    "blog-iso-19650-cde": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=1000&q=80",           # CDE cloud data network architecture
    "blog-bim-overview": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1000&q=80",          # BIM architectural 3D overview
    "blog-clash-detection": "https://images.unsplash.com/photo-1581092580497-e0d23cbdf1dc?auto=format&fit=crop&w=1000&q=80",       # Navisworks clash screen / technical workstation
    "blog-structural-design": "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=1000&q=80",        # Structural engineering drawings & codes
}

def process_images():
    output_dir = "Images"
    os.makedirs(output_dir, exist_ok=True)

    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}

    for key, url in IMAGE_MAP.items():
        temp_file = f"temp_{key}.jpg"
        webp_path = os.path.join(output_dir, f"{key}.webp")
        jpg_path = os.path.join(output_dir, f"{key}.jpg")

        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req) as response, open(temp_file, 'wb') as out_file:
                out_file.write(response.read())

            with Image.open(temp_file) as img:
                img = img.convert("RGB")
                width, height = img.size
                target_ratio = 16 / 10
                current_ratio = width / height

                if current_ratio > target_ratio:
                    new_width = int(height * target_ratio)
                    left = (width - new_width) // 2
                    img = img.crop((left, 0, left + new_width, height))
                else:
                    new_height = int(width / target_ratio)
                    top = (height - new_height) // 2
                    img = img.crop((0, top, width, top + new_height))

                # Resize to 960x600 for sharp 16:10 ratio and compact file size
                img = img.resize((960, 600), Image.Resampling.LANCZOS)

                img.save(webp_path, "WEBP", quality=68, optimize=True)
                img.save(jpg_path, "JPEG", quality=68, optimize=True)

                size_webp = os.path.getsize(webp_path) / 1024
                print(f"Processed {key}: WebP size = {size_webp:.1f} KB")

        except Exception as e:
            print(f"Error processing {key}: {e}")
        finally:
            if os.path.exists(temp_file):
                os.remove(temp_file)

if __name__ == "__main__":
    process_images()
