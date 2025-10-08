"""
Updated Scheduler for AirVision using Data.gov.in AQI data.
"""
import os
import time
import logging
import threading
import schedule
from dotenv import load_dotenv
from data_fetcher import sync_realtime_reading
from database import get_db_session
from sqlalchemy.orm import Session

# Load environment variables
load_dotenv()

# Logging setup
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("scheduler")

# Sync interval in minutes (default 60)
SYNC_INTERVAL = int(os.getenv("SYNC_INTERVAL_MINUTES", 60))

def sync_data():
    """Fetch and store AQI data."""
    logger.info("Running scheduled AQI sync (Data.gov.in)")
    session: Session = get_db_session()
    try:
        sync_realtime_reading(session)
    except Exception as e:
        session.rollback()
        logger.error(f"Error during sync: {e}")
    finally:
        session.close()
    logger.info(f"Next sync scheduled in {SYNC_INTERVAL} minutes.")

def run_scheduler():
    """Start background thread to run scheduled jobs."""
    stop_event = threading.Event()
    
    def worker():
        while not stop_event.is_set():
            schedule.run_pending()
            time.sleep(1)
    
    thread = threading.Thread(target=worker, daemon=True)
    thread.start()
    return stop_event

def init_scheduler():
    """Initialize the scheduler and run the first sync immediately."""
    logger.info(f"Scheduler initialized — interval: {SYNC_INTERVAL} min")
    
    # Schedule the recurring job
    schedule.every(SYNC_INTERVAL).minutes.do(sync_data)
    
    # Run the first sync immediately
    sync_data()
    
    # Start background thread
    stop_event = run_scheduler()
    return stop_event

if __name__ == "__main__":
    stop_event = init_scheduler()
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        logger.info("Scheduler stopped gracefully.")
        stop_event.set()
