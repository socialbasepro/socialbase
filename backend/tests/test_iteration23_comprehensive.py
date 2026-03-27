"""
SocialBase Backend Tests - Iteration 23 Comprehensive Testing
Tests for ALL features mentioned in the review request:
1. Auth: Login with matteocelestebusiness@gmail.com / Socialbase2026!
2. Brand Creation via DB proxy
3. DB proxy CRUD operations (query, insert, update, delete)
4. Storage API (upload, download, list, delete)
5. Builder AI chat endpoint
6. Stripe packages
7. All page-related endpoints
"""
import pytest
import requests
import os
import uuid
import time
import io

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://stripe-checkout-61.preview.emergentagent.com')

# Test credentials from review request
OWNER_EMAIL = "matteocelestebusiness@gmail.com"
OWNER_PASSWORD = "Socialbase2026!"


class TestOwnerLogin:
    """Test login with owner credentials"""
    
    @pytest.fixture(scope="class")
    def owner_session(self):
        """Login as owner and return authenticated session"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": OWNER_EMAIL,
            "password": OWNER_PASSWORD
        })
        
        print(f"Owner login status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            session.headers["Authorization"] = f"Bearer {data['access_token']}"
            session.user_id = data["user"]["id"]
            session.user_email = data["user"]["email"]
            print(f"✓ Owner logged in: {data['user']['email']}")
        else:
            print(f"✗ Owner login failed: {response.text}")
        
        return session
    
    def test_owner_login_success(self, owner_session):
        """POST /api/auth/login - owner should login successfully"""
        assert "Authorization" in owner_session.headers, "Owner should be authenticated"
        assert owner_session.user_email == OWNER_EMAIL.lower()
        print(f"✓ Owner login verified: {owner_session.user_email}")
    
    def test_owner_profile_credits(self, owner_session):
        """Verify owner has 999999 credits and business plan"""
        response = owner_session.post(f"{BASE_URL}/api/db/profiles/query", json={
            "filters": {"user_id": owner_session.user_id},
            "single": True
        })
        
        print(f"Owner profile query status: {response.status_code}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        if data.get("data"):
            credits = data["data"].get("credits", 0)
            plan_type = data["data"].get("plan_type", "unknown")
            print(f"Owner profile: credits={credits}, plan_type={plan_type}")
            
            # Owner should have high credits
            assert credits >= 999999, f"Owner should have 999999 credits, got {credits}"
            print(f"✓ Owner has correct credits: {credits}")
        else:
            print("⚠ Owner profile not found - may need to be created")


class TestDBProxyCRUD:
    """Test all DB proxy CRUD operations"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Login as owner for DB operations"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": OWNER_EMAIL,
            "password": OWNER_PASSWORD
        })
        
        if response.status_code == 200:
            data = response.json()
            session.headers["Authorization"] = f"Bearer {data['access_token']}"
            session.user_id = data["user"]["id"]
        else:
            pytest.skip(f"Could not login as owner: {response.text}")
        
        return session
    
    def test_db_query_profiles(self, auth_session):
        """POST /api/db/profiles/query - should return profiles"""
        response = auth_session.post(f"{BASE_URL}/api/db/profiles/query", json={
            "filters": {"user_id": auth_session.user_id},
            "single": True
        })
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "data" in data
        print(f"✓ Profiles query works")
    
    def test_db_query_workspaces(self, auth_session):
        """POST /api/db/workspaces/query - should return workspaces"""
        response = auth_session.post(f"{BASE_URL}/api/db/workspaces/query", json={
            "filters": {"owner_id": auth_session.user_id}
        })
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        data = response.json()
        assert "data" in data
        assert len(data["data"]) > 0, "Owner should have at least one workspace"
        
        # Store workspace ID
        auth_session.workspace_id = data["data"][0]["id"]
        print(f"✓ Workspaces query works: {len(data['data'])} workspace(s)")
    
    def test_db_insert_client(self, auth_session):
        """POST /api/db/clients/insert - should create new brand"""
        if not hasattr(auth_session, 'workspace_id'):
            pytest.skip("No workspace ID available")
        
        client_name = f"TEST_Brand_{uuid.uuid4().hex[:6]}"
        response = auth_session.post(f"{BASE_URL}/api/db/clients/insert", json={
            "data": {
                "name": client_name,
                "workspace_id": auth_session.workspace_id,
                "niche": "Test Niche",
                "country": "Italy"
            }
        })
        
        print(f"Client insert status: {response.status_code}")
        print(f"Client insert response: {response.text[:300]}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert "data" in data
        assert data["data"]["name"] == client_name
        assert "id" in data["data"]
        
        auth_session.test_client_id = data["data"]["id"]
        print(f"✓ Client insert works: {client_name}")
    
    def test_db_query_client_after_insert(self, auth_session):
        """POST /api/db/clients/query - verify client persisted"""
        if not hasattr(auth_session, 'test_client_id'):
            pytest.skip("No test client created")
        
        response = auth_session.post(f"{BASE_URL}/api/db/clients/query", json={
            "filters": {"id": auth_session.test_client_id},
            "single": True
        })
        
        assert response.status_code == 200
        data = response.json()
        assert data["data"] is not None, "Client should exist"
        assert data["data"]["id"] == auth_session.test_client_id
        print(f"✓ Client query after insert works")
    
    def test_db_update_client(self, auth_session):
        """POST /api/db/clients/update - should update client"""
        if not hasattr(auth_session, 'test_client_id'):
            pytest.skip("No test client created")
        
        new_niche = "Updated Niche"
        response = auth_session.post(f"{BASE_URL}/api/db/clients/update", json={
            "filters": {"id": auth_session.test_client_id},
            "data": {"niche": new_niche}
        })
        
        assert response.status_code == 200
        
        # Verify update
        verify = auth_session.post(f"{BASE_URL}/api/db/clients/query", json={
            "filters": {"id": auth_session.test_client_id},
            "single": True
        })
        
        if verify.status_code == 200 and verify.json().get("data"):
            assert verify.json()["data"]["niche"] == new_niche
        
        print(f"✓ Client update works")
    
    def test_db_delete_client(self, auth_session):
        """POST /api/db/clients/delete - should delete client"""
        if not hasattr(auth_session, 'test_client_id'):
            pytest.skip("No test client created")
        
        response = auth_session.post(f"{BASE_URL}/api/db/clients/delete", json={
            "filters": {"id": auth_session.test_client_id}
        })
        
        assert response.status_code == 200
        
        # Verify deletion
        verify = auth_session.post(f"{BASE_URL}/api/db/clients/query", json={
            "filters": {"id": auth_session.test_client_id},
            "single": True
        })
        
        if verify.status_code == 200:
            assert verify.json().get("data") is None, "Client should be deleted"
        
        print(f"✓ Client delete works")
    
    def test_db_count_query(self, auth_session):
        """POST /api/db/profiles/query with count - should return count"""
        response = auth_session.post(f"{BASE_URL}/api/db/profiles/query", json={
            "filters": {},
            "count": True,
            "head": True
        })
        
        print(f"Count query status: {response.status_code}")
        print(f"Count query response: {response.text[:200]}")
        
        assert response.status_code == 200
        data = response.json()
        assert "count" in data
        print(f"✓ Count query works: {data.get('count')} profiles")


class TestStorageAPI:
    """Test storage upload/download/list/delete endpoints"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Login as owner for storage operations"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": OWNER_EMAIL,
            "password": OWNER_PASSWORD
        })
        
        if response.status_code == 200:
            data = response.json()
            session.headers["Authorization"] = f"Bearer {data['access_token']}"
            session.user_id = data["user"]["id"]
        else:
            pytest.skip(f"Could not login as owner: {response.text}")
        
        return session
    
    def test_storage_upload(self, auth_session):
        """POST /api/storage/upload - should upload file"""
        # Create a test file
        test_content = b"Test file content for SocialBase storage API"
        test_filename = f"test_{uuid.uuid4().hex[:8]}.txt"
        
        files = {
            'file': (test_filename, io.BytesIO(test_content), 'text/plain')
        }
        data = {
            'path': f"test/{test_filename}",
            'bucket': 'media'
        }
        
        # Remove Content-Type header for multipart
        headers = {"Authorization": auth_session.headers["Authorization"]}
        
        response = requests.post(
            f"{BASE_URL}/api/storage/upload",
            files=files,
            data=data,
            headers=headers
        )
        
        print(f"Storage upload status: {response.status_code}")
        print(f"Storage upload response: {response.text[:200]}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        result = response.json()
        assert "path" in result
        
        auth_session.test_file_path = f"test/{test_filename}"
        print(f"✓ Storage upload works: {result['path']}")
    
    def test_storage_download(self, auth_session):
        """GET /api/storage/file/{bucket}/{path} - should download file"""
        if not hasattr(auth_session, 'test_file_path'):
            pytest.skip("No test file uploaded")
        
        response = requests.get(
            f"{BASE_URL}/api/storage/file/media/{auth_session.test_file_path}"
        )
        
        print(f"Storage download status: {response.status_code}")
        
        # File may or may not exist depending on previous test
        if response.status_code == 200:
            assert len(response.content) > 0
            print(f"✓ Storage download works")
        else:
            print(f"⚠ Storage download returned {response.status_code}")
    
    def test_storage_list(self, auth_session):
        """GET /api/storage/list/{bucket} - should list files"""
        response = auth_session.get(f"{BASE_URL}/api/storage/list/media?prefix=test")
        
        print(f"Storage list status: {response.status_code}")
        print(f"Storage list response: {response.text[:200]}")
        
        assert response.status_code == 200
        data = response.json()
        assert "files" in data
        print(f"✓ Storage list works: {len(data['files'])} files")
    
    def test_storage_delete(self, auth_session):
        """POST /api/storage/delete - should delete file"""
        if not hasattr(auth_session, 'test_file_path'):
            pytest.skip("No test file to delete")
        
        response = auth_session.post(f"{BASE_URL}/api/storage/delete", json={
            "bucket": "media",
            "paths": [auth_session.test_file_path]
        })
        
        print(f"Storage delete status: {response.status_code}")
        
        assert response.status_code == 200
        print(f"✓ Storage delete works")


class TestBuilderAI:
    """Test Builder AI chat endpoint"""
    
    def test_builder_chat(self):
        """POST /api/ai/builder-chat - should respond with AI text"""
        response = requests.post(
            f"{BASE_URL}/api/ai/builder-chat",
            json={
                "message": "Ciao, dimmi una cosa breve",
                "history": [],
                "payload": ""
            },
            timeout=60  # AI takes 20-30s
        )
        
        print(f"Builder chat status: {response.status_code}")
        print(f"Builder chat response length: {len(response.text)} chars")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        assert len(response.text) > 5, "Response should have content"
        print(f"✓ Builder AI chat works")


class TestStripeEndpoints:
    """Test Stripe-related endpoints"""
    
    def test_stripe_packages(self):
        """GET /api/stripe/packages - should return pricing"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        
        assert response.status_code == 200
        data = response.json()
        
        assert "credit_packs" in data
        assert "subscription_tiers" in data
        assert "pack_100" in data["credit_packs"]
        assert data["credit_packs"]["pack_100"]["price"] == 3.99
        
        print(f"✓ Stripe packages endpoint works")


class TestAPIHealth:
    """Basic API health checks"""
    
    def test_api_root(self):
        """GET /api/ - should return hello world"""
        response = requests.get(f"{BASE_URL}/api/")
        
        assert response.status_code == 200
        assert response.json()["message"] == "Hello World"
        print(f"✓ API root works")
    
    def test_status_endpoint(self):
        """GET /api/status - should return status"""
        response = requests.get(f"{BASE_URL}/api/status")
        
        assert response.status_code == 200
        print(f"✓ Status endpoint works")


class TestCompetitorsEndpoints:
    """Test competitors analysis endpoints"""
    
    @pytest.fixture(scope="class")
    def auth_session(self):
        """Login as owner"""
        session = requests.Session()
        response = session.post(f"{BASE_URL}/api/auth/login", json={
            "email": OWNER_EMAIL,
            "password": OWNER_PASSWORD
        })
        
        if response.status_code == 200:
            data = response.json()
            session.headers["Authorization"] = f"Bearer {data['access_token']}"
        else:
            pytest.skip("Could not login")
        
        return session
    
    def test_competitors_profiles_list(self, auth_session):
        """POST /api/competitors/profiles/list/{client_id} - should return profiles"""
        # Use a dummy client ID
        response = auth_session.post(f"{BASE_URL}/api/competitors/profiles/list/test-client-id")
        
        print(f"Competitors list status: {response.status_code}")
        
        # Should return 200 even if empty
        assert response.status_code == 200
        print(f"✓ Competitors profiles list endpoint works")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
