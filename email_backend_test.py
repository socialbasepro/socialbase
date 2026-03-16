#!/usr/bin/env python3
"""
Email System Test Suite for SocialBase
Tests all email endpoints using Resend service
"""

import requests
import sys
import json
from datetime import datetime
from typing import Dict, Any

class EmailSystemTester:
    def __init__(self, base_url="https://sb-deployment-ready.preview.emergentagent.com"):
        self.base_url = base_url.rstrip('/')
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.failed_tests = []
        self.test_email = "matteocelestebusiness@gmail.com"
        print(f"🔧 Testing Email System at: {self.base_url}")
        print(f"📧 Test email: {self.test_email}")

    def run_test(self, name: str, method: str, endpoint: str, expected_status: int, data: Dict[str, Any] = None) -> tuple:
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint.lstrip('/')}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        if data:
            print(f"   Data: {json.dumps(data, indent=2)}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)

            success = response.status_code == expected_status
            response_data = {}
            
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text}

            if success:
                self.tests_passed += 1
                print(f"✅ PASSED - Status: {response.status_code}")
                if response_data:
                    print(f"   Response: {json.dumps(response_data, indent=2)}")
            else:
                print(f"❌ FAILED - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {json.dumps(response_data, indent=2)}")
                self.failed_tests.append(f"{name}: Expected {expected_status}, got {response.status_code}")

            self.test_results.append({
                "name": name,
                "endpoint": endpoint,
                "method": method,
                "expected_status": expected_status,
                "actual_status": response.status_code,
                "success": success,
                "response": response_data,
                "url": url
            })

            return success, response_data

        except Exception as e:
            print(f"❌ FAILED - Network Error: {str(e)}")
            self.failed_tests.append(f"{name}: Network Error - {str(e)}")
            self.test_results.append({
                "name": name,
                "endpoint": endpoint,
                "method": method,
                "expected_status": expected_status,
                "actual_status": "ERROR",
                "success": False,
                "response": {"error": str(e)},
                "url": url
            })
            return False, {"error": str(e)}

    def test_email_test_endpoint(self):
        """Test the email test endpoint"""
        url = f"{self.base_url}/api/email/test?recipient_email={self.test_email}"
        headers = {'Content-Type': 'application/json'}
        self.tests_run += 1
        print(f"\n🔍 Testing Email Test Endpoint...")
        print(f"   URL: {url}")
        
        try:
            response = requests.post(url, headers=headers, timeout=30)
            success = response.status_code == 200
            
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text}
            
            if success:
                self.tests_passed += 1
                print(f"✅ PASSED - Status: {response.status_code}")
                print(f"   Response: {json.dumps(response_data, indent=2)}")
            else:
                print(f"❌ FAILED - Expected 200, got {response.status_code}")
                print(f"   Response: {json.dumps(response_data, indent=2)}")
                self.failed_tests.append(f"Email Test Endpoint: Expected 200, got {response.status_code}")
            
            return success, response_data
            
        except Exception as e:
            print(f"❌ FAILED - Network Error: {str(e)}")
            self.failed_tests.append(f"Email Test Endpoint: Network Error - {str(e)}")
            return False, {"error": str(e)}

    def test_welcome_email(self):
        """Test welcome email endpoint"""
        return self.run_test(
            "Welcome Email",
            "POST",
            "/api/email/welcome",
            200,
            data={
                "recipient_email": self.test_email,
                "full_name": "Test User",
                "confirmation_url": "https://socialbase.pro/auth?confirm=true"
            }
        )

    def test_confirmation_email(self):
        """Test email confirmation endpoint"""
        url = f"{self.base_url}/api/email/confirmation?recipient_email={self.test_email}&confirmation_url=https://socialbase.pro/auth?confirm=true"
        headers = {'Content-Type': 'application/json'}
        self.tests_run += 1
        print(f"\n🔍 Testing Email Confirmation...")
        print(f"   URL: {url}")
        
        try:
            response = requests.post(url, headers=headers, timeout=30)
            success = response.status_code == 200
            
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text}
            
            if success:
                self.tests_passed += 1
                print(f"✅ PASSED - Status: {response.status_code}")
                print(f"   Response: {json.dumps(response_data, indent=2)}")
            else:
                print(f"❌ FAILED - Expected 200, got {response.status_code}")
                print(f"   Response: {json.dumps(response_data, indent=2)}")
                self.failed_tests.append(f"Email Confirmation: Expected 200, got {response.status_code}")
            
            return success, response_data
            
        except Exception as e:
            print(f"❌ FAILED - Network Error: {str(e)}")
            self.failed_tests.append(f"Email Confirmation: Network Error - {str(e)}")
            return False, {"error": str(e)}

    def test_password_reset_email(self):
        """Test password reset email"""
        return self.run_test(
            "Password Reset Email",
            "POST",
            "/api/email/password-reset",
            200,
            data={
                "recipient_email": self.test_email,
                "reset_url": "https://socialbase.pro/auth?reset=token123"
            }
        )

    def test_email_change_email(self):
        """Test email change confirmation"""
        return self.run_test(
            "Email Change Confirmation",
            "POST",
            "/api/email/email-change",
            200,
            data={
                "recipient_email": self.test_email,
                "new_email": "newemail@example.com",
                "confirmation_url": "https://socialbase.pro/auth?email_change=true"
            }
        )

    def test_account_deleted_email(self):
        """Test account deleted notification"""
        return self.run_test(
            "Account Deleted Notification",
            "POST",
            "/api/email/account-deleted",
            200,
            data={
                "recipient_email": self.test_email,
                "full_name": "Test User"
            }
        )

    def test_notification_email(self):
        """Test generic notification email"""
        return self.run_test(
            "Generic Notification",
            "POST",
            "/api/email/notification",
            200,
            data={
                "recipient_email": self.test_email,
                "subject": "Test Notification",
                "title": "Sistema di Test",
                "message": "Questo è un messaggio di test dal sistema di notifiche SocialBase.",
                "action_url": "https://socialbase.pro",
                "action_text": "Vai a SocialBase"
            }
        )

    def test_invalid_email_format(self):
        """Test invalid email format"""
        return self.run_test(
            "Invalid Email Format",
            "POST",
            "/api/email/test",
            422,  # Validation error expected
            data={"recipient_email": "invalid-email"}
        )

    def test_missing_required_field(self):
        """Test missing required field for welcome email"""
        return self.run_test(
            "Missing Required Field (Welcome)",
            "POST",
            "/api/email/welcome",
            422,  # Validation error expected
            data={
                "recipient_email": self.test_email,
                # Missing full_name - this should fail
            }
        )

def main():
    """Main test function for email system"""
    print("\n" + "="*60)
    print("🚀 STARTING EMAIL SYSTEM TESTS")
    print("="*60)
    
    tester = EmailSystemTester()
    
    # Run all email tests
    email_tests = [
        tester.test_email_test_endpoint,
        tester.test_welcome_email,
        tester.test_confirmation_email,
        tester.test_password_reset_email,
        tester.test_email_change_email,
        tester.test_account_deleted_email,
        tester.test_notification_email,
        tester.test_invalid_email_format,
        tester.test_missing_required_field
    ]
    
    for test in email_tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test exception: {str(e)}")
            tester.failed_tests.append(f"{test.__name__}: Exception - {str(e)}")
    
    # Print final results
    print("\n" + "="*60)
    print("📊 EMAIL SYSTEM TEST SUMMARY")
    print("="*60)
    
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    
    print(f"✅ Tests passed: {tester.tests_passed}/{tester.tests_run}")
    print(f"📈 Success rate: {success_rate:.1f}%")
    
    if tester.failed_tests:
        print("\n❌ FAILED TESTS:")
        for failed_test in tester.failed_tests:
            print(f"   • {failed_test}")

    # Save results to JSON
    results = {
        "timestamp": datetime.now().isoformat(),
        "base_url": tester.base_url,
        "test_email": tester.test_email,
        "summary": {
            "total_tests": tester.tests_run,
            "passed": tester.tests_passed,
            "failed": tester.tests_run - tester.tests_passed,
            "success_rate": f"{success_rate:.1f}%"
        },
        "test_results": tester.test_results
    }
    
    with open("/app/email_test_results.json", 'w') as f:
        json.dump(results, f, indent=2)
    print(f"\n💾 Test results saved to: /app/email_test_results.json")
    
    # Return appropriate exit code
    return 0 if success_rate >= 85 else 1

if __name__ == "__main__":
    exit_code = main()
    print(f"\n🏁 Exiting with code: {exit_code}")
    sys.exit(exit_code)