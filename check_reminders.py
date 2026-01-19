import os
from datetime import datetime, timedelta
from supabase import create_client
import requests
import sys

# Environment variables
SUPABASE_URL = os.environ.get('SUPABASE_URL')
SUPABASE_KEY = os.environ.get('SUPABASE_KEY')
RENDER_BOT_URL = os.environ.get('RENDER_BOT_URL')

# Validate environment variables
if not all([SUPABASE_URL, SUPABASE_KEY, RENDER_BOT_URL]):
    print("❌ Error: Missing environment variables!")
    print(f"SUPABASE_URL: {'✅' if SUPABASE_URL else '❌'}")
    print(f"SUPABASE_KEY: {'✅' if SUPABASE_KEY else '❌'}")
    print(f"RENDER_BOT_URL: {'✅' if RENDER_BOT_URL else '❌'}")
    sys.exit(1)

# Initialize Supabase client
supabase = create_client(SUPABASE_URL, SUPABASE_KEY)

def check_and_send():
    """Check for upcoming renewals and send WhatsApp reminders via CallMeBot"""
    
    today = datetime.now().date()
    reminder_date = today + timedelta(days=7)  # Remind 7 days before renewal
    
    print(f"\n{'='*60}")
    print(f"🤖 WhatsApp Renewal Reminder Bot - CallMeBot")
    print(f"{'='*60}")
    print(f"📅 Today: {today.strftime('%d-%b-%Y')}")
    print(f"🔍 Looking for renewals on: {reminder_date.strftime('%d-%b-%Y')}")
    print(f"{'='*60}\n")
    
    try:
        # Query customers whose renewal date is exactly 7 days from now
        response = supabase.table('customers').select('*').eq('renewal_date', reminder_date.isoformat()).execute()
        
        customers = response.data
        print(f"👥 Found {len(customers)} customer(s) with upcoming renewals\n")
        
        if not customers:
            print("✅ No reminders to send today!")
            print(f"\n{'='*60}\n")
            return
        
        sent_count = 0
        skipped_count = 0
        failed_count = 0
        
        for customer in customers:
            customer_name = customer['name']
            customer_phone = customer['phone']
            last_reminded = customer.get('last_reminded')
            
            # Check if already reminded recently (within last 30 days)
            if last_reminded:
                last_date = datetime.fromisoformat(last_reminded).date()
                days_since_reminder = (today - last_date).days
                
                if days_since_reminder < 30:
                    print(f"⏭️  Skipping {customer_name} (reminded {days_since_reminder} days ago)")
                    skipped_count += 1
                    continue
            
            # Send WhatsApp message via Render bot (CallMeBot)
            try:
                print(f"📤 Sending reminder to {customer_name} ({customer_phone})...", end=" ")
                
                response = requests.post(
                    f"{RENDER_BOT_URL}/send-reminder",
                    json={
                        'phone': customer_phone,
                        'name': customer_name,
                        'renewal_date': customer['renewal_date'],
                        'amount': float(customer['paid_amt'])
                    },
                    timeout=30
                )
                
                if response.status_code == 200:
                    # Update last_reminded date in database
                    supabase.table('customers').update({
                        'last_reminded': today.isoformat()
                    }).eq('id', customer['id']).execute()
                    
                    print(f"✅ Sent!")
                    sent_count += 1
                else:
                    print(f"❌ Failed (HTTP {response.status_code})")
                    print(f"   Response: {response.text}")
                    failed_count += 1
                    
            except requests.exceptions.Timeout:
                print(f"❌ Timeout")
                failed_count += 1
            except Exception as e:
                print(f"❌ Error: {str(e)}")
                failed_count += 1
        
        # Summary
        print(f"\n{'='*60}")
        print(f"📊 SUMMARY")
        print(f"{'='*60}")
        print(f"✅ Messages Sent: {sent_count}")
        print(f"⏭️  Skipped (recently reminded): {skipped_count}")
        print(f"❌ Failed: {failed_count}")
        print(f"📱 Total Processed: {len(customers)}")
        print(f"{'='*60}\n")
        
    except Exception as e:
        print(f"❌ Database error: {e}")
        sys.exit(1)

if __name__ == "__main__":
    check_and_send()