import requests
import sys
import time
from datetime import datetime

class EmailServiceAPITester:
    def __init__(self, base_url="https://sb-deployment-ready.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def run_test(self, name, method, endpoint, expected_status, data=None, check_response=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, params=params, timeout=30)

            print(f"   Status: {response.status_code}")
            
            success = response.status_code == expected_status
            
            if success and check_response:
                try:
                    response_data = response.json()
                    success = check_response(response_data)
                    if not success:
                        self.failed_tests.append(f"{name}: Response validation failed")
                        print(f"❌ Failed - Response validation failed")
                        return False, {}
                except Exception as e:
                    success = False
                    self.failed_tests.append(f"{name}: JSON parsing failed - {str(e)}")
                    print(f"❌ Failed - JSON parsing error: {str(e)}")
                    return False, {}
            
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    return True, response.json() if response.content else {}
                except:
                    return True, {}
            else:
                self.failed_tests.append(f"{name}: Expected {expected_status}, got {response.status_code}")
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.text[:200]
                    print(f"   Error detail: {error_detail}")
                except:
                    pass
                return False, {}

        except requests.exceptions.Timeout:
            self.failed_tests.append(f"{name}: Request timeout (30s)")
            print(f"❌ Failed - Request timeout (30s)")
            return False, {}
        except Exception as e:
            self.failed_tests.append(f"{name}: {str(e)}")
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    # ━━━ EMAIL SERVICE TESTS ━━━

    def test_collaborator_invite_email(self):
        """Test collaborator invitation email endpoint"""
        def check_response(data):
            return (data.get('status') == 'success' and 
                   'message' in data and 
                   'matteocelestebusiness@gmail.com' in data.get('message', ''))
        
        return self.run_test(
            "Collaborator Invite Email",
            "POST",
            "email/collaborator-invite",
            200,
            data={
                "recipient_email": "matteocelestebusiness@gmail.com",
                "brand_name": "Test Brand",
                "role": "editor",
                "inviter_name": "Test User",
                "app_url": "https://socialbase.pro"
            },
            check_response=check_response
        )

    def test_ped_notification_email(self):
        """Test PED notification email endpoint"""
        def check_response(data):
            return (data.get('status') == 'success' and 
                   'message' in data and 
                   'recipients' in data.get('message', '') and
                   'details' in data)
        
        return self.run_test(
            "PED Notification Email",
            "POST",
            "email/ped-notification",
            200,
            data={
                "emails": ["matteocelestebusiness@gmail.com"],
                "brand_name": "Test Brand",
                "ped_url": "https://socialbase.pro/ped"
            },
            check_response=check_response
        )

    def test_affiliate_payout_requested_email(self):
        """Test affiliate payout requested email endpoint"""
        def check_response(data):
            return (data.get('status') == 'success' and 
                   'message' in data and 
                   'requested' in data.get('message', ''))
        
        return self.run_test(
            "Affiliate Payout Requested Email",
            "POST",
            "email/affiliate-payout",
            200,
            data={
                "recipient_email": "matteocelestebusiness@gmail.com",
                "amount": 150.00,
                "status": "requested",
                "paypal_email": "test@paypal.com"
            },
            check_response=check_response
        )

    def test_affiliate_payout_paid_email(self):
        """Test affiliate payout paid email endpoint"""
        def check_response(data):
            return (data.get('status') == 'success' and 
                   'message' in data and 
                   'paid' in data.get('message', ''))
        
        return self.run_test(
            "Affiliate Payout Paid Email",
            "POST",
            "email/affiliate-payout",
            200,
            data={
                "recipient_email": "matteocelestebusiness@gmail.com",
                "amount": 150.00,
                "status": "paid"
            },
            check_response=check_response
        )

    def test_affiliate_referral_registered_email(self):
        """Test affiliate new referral registered email endpoint"""
        def check_response(data):
            return (data.get('status') == 'success' and 
                   'message' in data and 
                   'Referral notification' in data.get('message', ''))
        
        return self.run_test(
            "Affiliate Referral Registered Email",
            "POST",
            "email/affiliate-referral",
            200,
            data={
                "recipient_email": "matteocelestebusiness@gmail.com",
                "referred_email": "newuser@example.com",
                "referral_status": "registered"
            },
            check_response=check_response
        )

    def test_affiliate_referral_converted_email(self):
        """Test affiliate new referral converted email endpoint"""
        def check_response(data):
            return (data.get('status') == 'success' and 
                   'message' in data and 
                   'Referral notification' in data.get('message', ''))
        
        return self.run_test(
            "Affiliate Referral Converted Email",
            "POST",
            "email/affiliate-referral",
            200,
            data={
                "recipient_email": "matteocelestebusiness@gmail.com",
                "referred_email": "converted@example.com",
                "referral_status": "converted"
            },
            check_response=check_response
        )

    def test_test_email_endpoint(self):
        """Test the test email endpoint"""
        def check_response(data):
            return (data.get('status') == 'success' and 
                   'message' in data and 
                   'email_id' in data)
        
        return self.run_test(
            "Test Email Endpoint",
            "POST",
            "email/test",
            200,
            params={
                "recipient_email": "matteocelestebusiness@gmail.com"
            },
            check_response=check_response
        )

    # ━━━ ERROR HANDLING TESTS ━━━

    def test_invalid_email_format(self):
        """Test email endpoint with invalid email format"""
        return self.run_test(
            "Invalid Email Format",
            "POST",
            "email/collaborator-invite",
            422,  # Pydantic validation error
            data={
                "recipient_email": "invalid-email",
                "brand_name": "Test Brand",
                "role": "editor"
            }
        )

    def test_missing_required_fields(self):
        """Test email endpoint with missing required fields"""
        return self.run_test(
            "Missing Required Fields",
            "POST",
            "email/collaborator-invite",
            422,  # Pydantic validation error
            data={
                "recipient_email": "test@example.com"
                # Missing brand_name and role
            }
        )

    def test_invalid_payout_status(self):
        """Test affiliate payout with invalid status"""
        return self.run_test(
            "Invalid Payout Status",
            "POST",
            "email/affiliate-payout",
            400,  # Bad request for invalid status
            data={
                "recipient_email": "matteocelestebusiness@gmail.com",
                "amount": 100.00,
                "status": "invalid_status"
            }
        )

    # ━━━ LEGACY TESTS (KEEP FOR BACKWARD COMPATIBILITY) ━━━

    def test_root_endpoint(self):
        """Test basic API connectivity"""
        def check_response(data):
            return data.get('message') == 'Hello World'
        
        return self.run_test(
            "Root Endpoint",
            "GET",
            "",
            200,
            check_response=check_response
        )

def main():
    print("🚀 Starting Backend API Tests for Email Service")
    print("=" * 60)
    
    tester = EmailServiceAPITester()
    
    # Run all tests - focusing on email functionality
    email_tests = [
        tester.test_root_endpoint,  # Basic connectivity
        tester.test_test_email_endpoint,  # Test email functionality first
        tester.test_collaborator_invite_email,
        tester.test_ped_notification_email,
        tester.test_affiliate_payout_requested_email,
        tester.test_affiliate_payout_paid_email,
        tester.test_affiliate_referral_registered_email,
        tester.test_affiliate_referral_converted_email,
        tester.test_invalid_email_format,
        tester.test_missing_required_fields,
        tester.test_invalid_payout_status
    ]
    
    print(f"\n📧 Running {len(email_tests)} email service tests...")
    
    for test in email_tests:
        try:
            test()
            # Add delay between email tests to avoid rate limiting
            if 'email' in test.__name__.lower() and test != email_tests[-1]:
                time.sleep(1)  # 1 second delay to respect rate limits
        except Exception as e:
            print(f"❌ Test exception: {str(e)}")
            tester.failed_tests.append(f"{test.__name__}: Exception - {str(e)}")
    
    # Print final results
    print("\n" + "=" * 60)
    print("🏁 EMAIL SERVICE TEST RESULTS")
    print(f"📊 Tests passed: {tester.tests_passed}/{tester.tests_run}")
    print(f"✅ Success rate: {(tester.tests_passed/tester.tests_run*100):.1f}%")
    
    if tester.failed_tests:
        print("\n❌ Failed Tests:")
        for failed_test in tester.failed_tests:
            print(f"   • {failed_test}")
    else:
        print("\n🎉 All email service tests passed!")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())