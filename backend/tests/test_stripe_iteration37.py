"""
Test Stripe Payment Endpoints - Iteration 37
Tests for:
- GET /api/stripe/packages - Credit packs and subscription tiers
- POST /api/stripe/create-checkout-session - Credit pack & subscription checkout
- POST /api/stripe/purchase-credits - Shortcut for credit pack purchase
- POST /api/stripe/checkout-status - Payment status check

Backend prices (from server.py lines 59-71):
CREDIT_PACK_PRICES = {
    "pack_100":  {"credits": 100,  "price": 4.99},
    "pack_250":  {"credits": 250,  "price": 10.99},
    "pack_500":  {"credits": 500,  "price": 19.99},
    "pack_1000": {"credits": 1000, "price": 34.99},
    "pack_5000": {"credits": 5000, "price": 149.99},
}

SUBSCRIPTION_TIERS = {
    "starter":  {"label": "Starter",  "price": 49.00,  "credits": 500},
    "pro":      {"label": "Pro",      "price": 99.00,  "credits": 2000},
    "business": {"label": "Business", "price": 199.00, "credits": 6000},
}
"""

import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestStripePackages:
    """Test GET /api/stripe/packages endpoint"""
    
    def test_get_packages_returns_200(self):
        """GET /api/stripe/packages should return 200"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        assert response.status_code == 200
        print(f"✓ GET /api/stripe/packages returned 200")
    
    def test_packages_has_credit_packs_structure(self):
        """Response should have credit_packs with correct structure"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        data = response.json()
        
        assert "credit_packs" in data
        packs = data["credit_packs"]
        
        # Verify all 5 packs exist
        expected_packs = ["pack_100", "pack_250", "pack_500", "pack_1000", "pack_5000"]
        for pack_id in expected_packs:
            assert pack_id in packs, f"Missing pack: {pack_id}"
        
        print(f"✓ All 5 credit packs exist: {expected_packs}")
    
    def test_credit_pack_prices_correct(self):
        """Verify credit pack prices are correct (60% margin pricing)"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        packs = response.json()["credit_packs"]
        
        # Updated prices from server.py lines 59-65
        expected_prices = {
            "pack_100": {"credits": 100, "price": 4.99},
            "pack_250": {"credits": 250, "price": 10.99},
            "pack_500": {"credits": 500, "price": 19.99},
            "pack_1000": {"credits": 1000, "price": 34.99},
            "pack_5000": {"credits": 5000, "price": 149.99},
        }
        
        for pack_id, expected in expected_prices.items():
            actual = packs[pack_id]
            assert actual["credits"] == expected["credits"], f"{pack_id}: expected {expected['credits']} credits, got {actual['credits']}"
            assert actual["price"] == expected["price"], f"{pack_id}: expected €{expected['price']}, got €{actual['price']}"
        
        print(f"✓ All credit pack prices verified")
    
    def test_subscription_tiers_structure(self):
        """Response should have subscription_tiers with correct structure"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        data = response.json()
        
        assert "subscription_tiers" in data
        tiers = data["subscription_tiers"]
        
        # Verify all 3 tiers exist
        expected_tiers = ["starter", "pro", "business"]
        for tier_key in expected_tiers:
            assert tier_key in tiers, f"Missing tier: {tier_key}"
        
        print(f"✓ All 3 subscription tiers exist: {expected_tiers}")
    
    def test_subscription_tier_prices_correct(self):
        """Verify subscription tier prices and credits are correct"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        tiers = response.json()["subscription_tiers"]
        
        # Updated prices from server.py lines 67-71
        expected_tiers = {
            "starter": {"label": "Starter", "price": 49.00, "credits": 500},
            "pro": {"label": "Pro", "price": 99.00, "credits": 2000},
            "business": {"label": "Business", "price": 199.00, "credits": 6000},
        }
        
        for tier_key, expected in expected_tiers.items():
            actual = tiers[tier_key]
            assert actual["label"] == expected["label"], f"{tier_key}: label mismatch"
            assert actual["price"] == expected["price"], f"{tier_key}: expected €{expected['price']}, got €{actual['price']}"
            assert actual["credits"] == expected["credits"], f"{tier_key}: expected {expected['credits']} credits, got {actual['credits']}"
        
        print(f"✓ All subscription tier prices and credits verified")


class TestStripeCreateCheckoutSession:
    """Test POST /api/stripe/create-checkout-session endpoint"""
    
    def test_create_checkout_session_with_pack_id(self):
        """Create checkout session for credit pack returns URL and session_id"""
        response = requests.post(
            f"{BASE_URL}/api/stripe/create-checkout-session",
            json={"pack_id": "pack_100", "origin_url": BASE_URL}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "url" in data
        assert "session_id" in data
        assert data["url"].startswith("https://checkout.stripe.com")
        assert data["session_id"].startswith("cs_test_")
        
        print(f"✓ Credit pack checkout session created: {data['session_id'][:30]}...")
    
    def test_create_checkout_session_with_tier_key(self):
        """Create checkout session for subscription returns URL and session_id"""
        response = requests.post(
            f"{BASE_URL}/api/stripe/create-checkout-session",
            json={"tier_key": "starter", "origin_url": BASE_URL}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "url" in data
        assert "session_id" in data
        assert data["url"].startswith("https://checkout.stripe.com")
        
        print(f"✓ Subscription checkout session created: {data['session_id'][:30]}...")
    
    def test_create_checkout_all_pack_ids(self):
        """Create checkout sessions for all credit pack IDs"""
        pack_ids = ["pack_100", "pack_250", "pack_500", "pack_1000", "pack_5000"]
        
        for pack_id in pack_ids:
            response = requests.post(
                f"{BASE_URL}/api/stripe/create-checkout-session",
                json={"pack_id": pack_id, "origin_url": BASE_URL}
            )
            assert response.status_code == 200, f"Failed for {pack_id}"
            data = response.json()
            assert "url" in data and "session_id" in data
            print(f"  ✓ {pack_id} checkout OK")
        
        print(f"✓ All 5 credit pack checkout sessions verified")
    
    def test_create_checkout_all_tier_keys(self):
        """Create checkout sessions for all subscription tiers"""
        tier_keys = ["starter", "pro", "business"]
        
        for tier_key in tier_keys:
            response = requests.post(
                f"{BASE_URL}/api/stripe/create-checkout-session",
                json={"tier_key": tier_key, "origin_url": BASE_URL}
            )
            assert response.status_code == 200, f"Failed for {tier_key}"
            data = response.json()
            assert "url" in data and "session_id" in data
            print(f"  ✓ {tier_key} checkout OK")
        
        print(f"✓ All 3 subscription tier checkout sessions verified")
    
    def test_invalid_pack_id_returns_400(self):
        """Invalid pack_id should return 400 error"""
        response = requests.post(
            f"{BASE_URL}/api/stripe/create-checkout-session",
            json={"pack_id": "invalid_pack", "origin_url": BASE_URL}
        )
        
        assert response.status_code == 400
        data = response.json()
        assert "detail" in data
        
        print(f"✓ Invalid pack_id returns 400: {data['detail']}")
    
    def test_invalid_tier_key_returns_400(self):
        """Invalid tier_key should return 400 error"""
        response = requests.post(
            f"{BASE_URL}/api/stripe/create-checkout-session",
            json={"tier_key": "invalid_tier", "origin_url": BASE_URL}
        )
        
        assert response.status_code == 400
        data = response.json()
        assert "detail" in data
        
        print(f"✓ Invalid tier_key returns 400: {data['detail']}")


class TestStripePurchaseCredits:
    """Test POST /api/stripe/purchase-credits endpoint (shortcut for credit packs)"""
    
    def test_purchase_credits_shortcut_works(self):
        """purchase-credits endpoint should create checkout for credit pack"""
        response = requests.post(
            f"{BASE_URL}/api/stripe/purchase-credits",
            json={"pack_id": "pack_500", "origin_url": BASE_URL}
        )
        
        assert response.status_code == 200
        data = response.json()
        
        assert "url" in data
        assert "session_id" in data
        assert data["url"].startswith("https://checkout.stripe.com")
        
        print(f"✓ purchase-credits shortcut works: {data['session_id'][:30]}...")
    
    def test_purchase_credits_invalid_pack_returns_400(self):
        """purchase-credits with invalid pack_id returns 400"""
        response = requests.post(
            f"{BASE_URL}/api/stripe/purchase-credits",
            json={"pack_id": "pack_999999", "origin_url": BASE_URL}
        )
        
        assert response.status_code == 400
        data = response.json()
        assert "detail" in data
        
        print(f"✓ purchase-credits invalid pack returns 400: {data['detail']}")
    
    def test_purchase_credits_all_packs(self):
        """Test purchase-credits for all valid pack IDs"""
        pack_ids = ["pack_100", "pack_250", "pack_500", "pack_1000", "pack_5000"]
        
        for pack_id in pack_ids:
            response = requests.post(
                f"{BASE_URL}/api/stripe/purchase-credits",
                json={"pack_id": pack_id, "origin_url": BASE_URL}
            )
            assert response.status_code == 200, f"Failed for {pack_id}"
        
        print(f"✓ purchase-credits works for all {len(pack_ids)} pack IDs")


class TestStripeCheckoutStatus:
    """Test POST /api/stripe/checkout-status endpoint"""
    
    def test_checkout_status_returns_valid_response(self):
        """checkout-status should return status for valid session"""
        # First create a session
        create_resp = requests.post(
            f"{BASE_URL}/api/stripe/create-checkout-session",
            json={"pack_id": "pack_100", "origin_url": BASE_URL}
        )
        session_id = create_resp.json()["session_id"]
        
        # Check status
        status_resp = requests.post(
            f"{BASE_URL}/api/stripe/checkout-status",
            json={"session_id": session_id}
        )
        
        assert status_resp.status_code == 200
        data = status_resp.json()
        
        # Verify response structure
        assert "status" in data
        assert "payment_status" in data
        assert "amount_total" in data
        assert "currency" in data
        assert "metadata" in data
        
        # Verify values
        assert data["status"] == "open"  # New session is open
        assert data["payment_status"] == "unpaid"  # Not paid yet
        assert data["currency"] == "eur"
        assert data["amount_total"] == 499  # €4.99 = 499 cents
        
        # Verify metadata
        assert data["metadata"]["type"] == "credit_pack"
        assert data["metadata"]["pack_id"] == "pack_100"
        assert data["metadata"]["credits"] == "100"
        
        print(f"✓ checkout-status returns correct structure and values")
    
    def test_checkout_status_for_subscription(self):
        """checkout-status for subscription tier session"""
        # First create a subscription session
        create_resp = requests.post(
            f"{BASE_URL}/api/stripe/create-checkout-session",
            json={"tier_key": "pro", "origin_url": BASE_URL}
        )
        session_id = create_resp.json()["session_id"]
        
        # Check status
        status_resp = requests.post(
            f"{BASE_URL}/api/stripe/checkout-status",
            json={"session_id": session_id}
        )
        
        assert status_resp.status_code == 200
        data = status_resp.json()
        
        # Verify subscription metadata
        assert data["metadata"]["type"] == "subscription"
        assert data["metadata"]["tier_key"] == "pro"
        assert data["metadata"]["credits"] == "2000"
        assert data["amount_total"] == 9900  # €99.00 = 9900 cents
        
        print(f"✓ checkout-status for subscription returns correct metadata")


class TestAuthEndpoint:
    """Test auth endpoint for login"""
    
    def test_login_with_test_credentials(self):
        """Test login with testuser@example.com / Test1234!"""
        response = requests.post(
            f"{BASE_URL}/api/auth/login",
            json={"email": "testuser@example.com", "password": "Test1234!"}
        )
        
        # Check if user exists or needs to be created
        if response.status_code == 401:
            # User doesn't exist, try to register
            reg_resp = requests.post(
                f"{BASE_URL}/api/auth/register",
                json={
                    "email": "testuser@example.com",
                    "password": "Test1234!",
                    "full_name": "Test User"
                }
            )
            print(f"Registration response: {reg_resp.status_code} - {reg_resp.text[:200]}")
            
            # Try login again
            response = requests.post(
                f"{BASE_URL}/api/auth/login",
                json={"email": "testuser@example.com", "password": "Test1234!"}
            )
        
        print(f"Login response: {response.status_code}")
        if response.status_code == 200:
            data = response.json()
            assert "access_token" in data
            assert "user" in data
            print(f"✓ Login successful, token: {data['access_token'][:30]}...")
        else:
            print(f"Login failed: {response.text[:200]}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
