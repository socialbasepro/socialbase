"""
Iteration 27 Backend Tests
Tests for:
- Competitors API (merged single page with platform toggle)
- Stripe checkout endpoints
- Stripe packages endpoint
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials
TEST_CLIENT_ID = "f3171e0e-7a52-4dd1-9dfc-ad3c3c5a913e"


class TestCompetitorsAPI:
    """Competitors API tests - profiles, ranking, settings"""

    def test_profiles_list(self):
        """POST /api/competitors/profiles/list/{client_id} returns profiles"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}", json={})
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Expected list of profiles"
        print(f"✓ Profiles list returned {len(data)} profiles")
        
        # Check for TikTok and Instagram profiles
        tiktok_profiles = [p for p in data if p.get('platform') == 'tiktok']
        instagram_profiles = [p for p in data if p.get('platform') == 'instagram']
        print(f"  - TikTok profiles: {len(tiktok_profiles)}")
        print(f"  - Instagram profiles: {len(instagram_profiles)}")
        
        return data

    def test_profiles_have_required_fields(self):
        """Profiles have required fields: id, username, platform, display_name"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/list/{TEST_CLIENT_ID}", json={})
        assert response.status_code == 200
        
        data = response.json()
        if len(data) > 0:
            profile = data[0]
            required_fields = ['id', 'username', 'platform', 'display_name']
            for field in required_fields:
                assert field in profile, f"Missing field: {field}"
            print(f"✓ Profile has all required fields: {required_fields}")

    def test_ranking_endpoint(self):
        """POST /api/competitors/ranking/{client_id} returns ranking with content"""
        response = requests.post(f"{BASE_URL}/api/competitors/ranking/{TEST_CLIENT_ID}", json={})
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert 'ranking' in data, "Expected 'ranking' key in response"
        assert isinstance(data['ranking'], list), "Expected ranking to be a list"
        print(f"✓ Ranking returned {len(data['ranking'])} content items")
        
        if len(data['ranking']) > 0:
            item = data['ranking'][0]
            # Check content item fields
            expected_fields = ['username', 'platform', 'likes', 'url']
            for field in expected_fields:
                assert field in item, f"Missing field in content item: {field}"
            print(f"✓ Content items have required fields")

    def test_settings_get(self):
        """POST /api/competitors/settings/get/{client_id} returns settings"""
        response = requests.post(f"{BASE_URL}/api/competitors/settings/get/{TEST_CLIENT_ID}", json={})
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        # Settings should have notification fields
        expected_fields = ['auto_update_enabled', 'email_enabled', 'email_time', 'inapp_enabled']
        for field in expected_fields:
            assert field in data, f"Missing settings field: {field}"
        print(f"✓ Settings returned with all fields: {expected_fields}")

    def test_settings_save(self):
        """POST /api/competitors/settings/save saves and returns settings"""
        payload = {
            "client_id": TEST_CLIENT_ID,
            "auto_update_enabled": True,
            "email_enabled": False,
            "email_time": "09:00",
            "inapp_enabled": True
        }
        response = requests.post(f"{BASE_URL}/api/competitors/settings/save", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data.get('auto_update_enabled') == True, "auto_update_enabled should be True"
        print(f"✓ Settings saved successfully")


class TestStripeAPI:
    """Stripe checkout and packages API tests"""

    def test_stripe_packages(self):
        """GET /api/stripe/packages returns credit_packs and subscription_tiers"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert 'credit_packs' in data, "Expected 'credit_packs' in response"
        assert 'subscription_tiers' in data, "Expected 'subscription_tiers' in response"
        
        # Verify credit packs structure (dict keyed by pack_id)
        credit_packs = data['credit_packs']
        assert isinstance(credit_packs, dict), "credit_packs should be a dict"
        assert len(credit_packs) > 0, "Expected at least one credit pack"
        
        # Check first pack structure
        pack_id = list(credit_packs.keys())[0]
        pack = credit_packs[pack_id]
        assert 'credits' in pack, "Credit pack should have credits"
        assert 'price' in pack, "Credit pack should have price"
        
        # Verify subscription tiers structure (dict keyed by tier_key)
        tiers = data['subscription_tiers']
        assert isinstance(tiers, dict), "subscription_tiers should be a dict"
        assert len(tiers) > 0, "Expected at least one subscription tier"
        
        tier_key = list(tiers.keys())[0]
        tier = tiers[tier_key]
        assert 'credits' in tier, "Subscription tier should have credits"
        
        print(f"✓ Stripe packages: {len(credit_packs)} credit packs, {len(tiers)} tiers")

    def test_create_checkout_session_subscription(self):
        """POST /api/stripe/create-checkout-session returns valid checkout URL for subscription"""
        payload = {
            "tier_key": "starter",
            "origin_url": "https://stripe-checkout-61.preview.emergentagent.com"
        }
        response = requests.post(f"{BASE_URL}/api/stripe/create-checkout-session", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert 'url' in data, "Expected 'url' in response"
        assert data['url'].startswith('http'), "URL should be a valid HTTP URL"
        assert 'session_id' in data, "Expected 'session_id' in response"
        print(f"✓ Checkout session created for subscription: {data['session_id'][:20]}...")

    def test_purchase_credits(self):
        """POST /api/stripe/purchase-credits returns valid checkout URL"""
        payload = {
            "pack_id": "pack_100",
            "origin_url": "https://stripe-checkout-61.preview.emergentagent.com"
        }
        response = requests.post(f"{BASE_URL}/api/stripe/purchase-credits", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert 'url' in data, "Expected 'url' in response"
        assert data['url'].startswith('http'), "URL should be a valid HTTP URL"
        assert 'session_id' in data, "Expected 'session_id' in response"
        print(f"✓ Credit purchase checkout created: {data['session_id'][:20]}...")

    def test_purchase_credits_invalid_pack(self):
        """POST /api/stripe/purchase-credits with invalid pack_id returns 400"""
        payload = {
            "pack_id": "invalid_pack",
            "origin_url": "https://stripe-checkout-61.preview.emergentagent.com"
        }
        response = requests.post(f"{BASE_URL}/api/stripe/purchase-credits", json=payload)
        assert response.status_code == 400, f"Expected 400 for invalid pack, got {response.status_code}"
        print(f"✓ Invalid pack_id correctly returns 400")


class TestAPIHealth:
    """Basic API health checks"""

    def test_api_root(self):
        """GET /api/ returns Hello World"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert 'message' in data
        print(f"✓ API root accessible")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
