from sqlalchemy import create_engine, text

DATABASE_URL = "postgresql://postgres:root@localhost:5432/airvision"

# Connect to DB
engine = create_engine(DATABASE_URL)

with engine.connect() as conn:
    result = conn.execute(text("""
        SELECT s.name AS station, r.pm25, r.timestamp
        FROM station_readings r
        JOIN stations s ON r.station_id = s.id
        ORDER BY r.timestamp DESC
        LIMIT 10;
    """))
    for row in result:
        print(f"{row.station}: {row.pm25} µg/m³ at {row.timestamp}")
