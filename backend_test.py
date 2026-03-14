import requests
import sys
from datetime import datetime

class ProfilePreviewAPITester:
    def __init__(self, base_url="https://repo-analyzer-197.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.failed_tests = []

    def run_test(self, name, method, endpoint, expected_status, data=None, check_response=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, timeout=30)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, timeout=30)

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

    def test_status_endpoint_create(self):
        """Test status creation endpoint"""
        def check_response(data):
            return (data.get('client_name') == 'test_client' and 
                   'id' in data and 'timestamp' in data)
        
        return self.run_test(
            "Status Creation",
            "POST",
            "status",
            200,
            data={"client_name": "test_client"},
            check_response=check_response
        )

    def test_status_endpoint_get(self):
        """Test status retrieval endpoint"""
        def check_response(data):
            return isinstance(data, list)
        
        return self.run_test(
            "Status Retrieval",
            "GET",
            "status",
            200,
            check_response=check_response
        )

    def test_profile_preview_tiktok_valid(self):
        """Test TikTok profile preview with a valid username"""
        def check_response(data):
            # Check that we get expected fields
            expected_fields = ['avatar', 'displayName', 'followers', 'following', 'likes', 'verified']
            has_fields = all(field in data for field in expected_fields)
            
            # displayName should not be None/empty for valid profiles
            has_display_name = data.get('displayName') is not None
            
            print(f"   Response fields: {list(data.keys())}")
            print(f"   Display name: {data.get('displayName')}")
            print(f"   Followers: {data.get('followers')}")
            print(f"   Likes: {data.get('likes')}")
            print(f"   Avatar: {data.get('avatar') is not None}")
            
            return has_fields and has_display_name
        
        return self.run_test(
            "TikTok Profile Preview - Valid User",
            "POST",
            "profile-preview",
            200,
            data={"username": "khaby.lame", "platform": "tiktok"},
            check_response=check_response
        )

    def test_profile_preview_tiktok_url(self):
        """Test TikTok profile preview with a full URL"""
        def check_response(data):
            expected_fields = ['avatar', 'displayName', 'followers', 'following', 'likes', 'verified']
            has_fields = all(field in data for field in expected_fields)
            
            print(f"   URL extraction test - Display name: {data.get('displayName')}")
            
            return has_fields and data.get('displayName') is not None
        
        return self.run_test(
            "TikTok Profile Preview - URL Input",
            "POST",
            "profile-preview", 
            200,
            data={"username": "https://www.tiktok.com/@charlidamelio", "platform": "tiktok"},
            check_response=check_response
        )

    def test_profile_preview_invalid_platform(self):
        """Test profile preview with invalid platform"""
        return self.run_test(
            "Profile Preview - Invalid Platform",
            "POST",
            "profile-preview",
            400,
            data={"username": "testuser", "platform": "invalidplatform"}
        )

    def test_profile_preview_missing_data(self):
        """Test profile preview with missing required data"""
        return self.run_test(
            "Profile Preview - Missing Data",
            "POST",
            "profile-preview",
            422,
            data={"username": "testuser"}  # Missing platform
        )

    def test_profile_preview_instagram(self):
        """Test Instagram profile preview (should return placeholder)"""
        def check_response(data):
            expected_fields = ['avatar', 'displayName', 'followers', 'following', 'posts', 'verified']
            has_fields = all(field in data for field in expected_fields)
            
            # For Instagram, we expect placeholder avatar
            has_avatar = data.get('avatar') is not None
            
            print(f"   Instagram response - Display name: {data.get('displayName')}")
            print(f"   Instagram response - Avatar: {data.get('avatar') is not None}")
            
            return has_fields and has_avatar
        
        return self.run_test(
            "Instagram Profile Preview",
            "POST",
            "profile-preview",
            200,
            data={"username": "instagram", "platform": "instagram"},
            check_response=check_response
        )

def main():
    print("🚀 Starting Backend API Tests for TikTok Profile Builder")
    print("=" * 60)
    
    tester = ProfilePreviewAPITester()
    
    # Run all tests
    tests = [
        tester.test_root_endpoint,
        tester.test_status_endpoint_create,
        tester.test_status_endpoint_get,
        tester.test_profile_preview_tiktok_valid,
        tester.test_profile_preview_tiktok_url,
        tester.test_profile_preview_invalid_platform,
        tester.test_profile_preview_missing_data,
        tester.test_profile_preview_instagram
    ]
    
    for test in tests:
        try:
            test()
        except Exception as e:
            print(f"❌ Test exception: {str(e)}")
            tester.failed_tests.append(f"{test.__name__}: Exception - {str(e)}")
    
    # Print final results
    print("\n" + "=" * 60)
    print("🏁 TEST RESULTS")
    print(f"📊 Tests passed: {tester.tests_passed}/{tester.tests_run}")
    print(f"✅ Success rate: {(tester.tests_passed/tester.tests_run*100):.1f}%")
    
    if tester.failed_tests:
        print("\n❌ Failed Tests:")
        for failed_test in tester.failed_tests:
            print(f"   • {failed_test}")
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())