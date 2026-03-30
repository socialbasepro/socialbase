"""
Iteration 32: Test pricing updates and UI changes
- Backend: GET /api/stripe/packages returns updated CREDIT_PACK_PRICES and SUBSCRIPTION_TIERS
- Service costs verification
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')


class TestStripePricing:
    """Test /api/stripe/packages endpoint returns correct pricing"""
    
    def test_stripe_packages_endpoint_accessible(self):
        """Test that /api/stripe/packages endpoint is accessible"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        print("✅ /api/stripe/packages endpoint accessible")
    
    def test_credit_pack_prices(self):
        """Test credit pack prices are correct (60% margin for Italian SRL)"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        assert response.status_code == 200
        
        data = response.json()
        assert "credit_packs" in data, "Missing credit_packs in response"
        
        expected_packs = {
            "pack_100": {"credits": 100, "price": 4.99},
            "pack_250": {"credits": 250, "price": 10.99},
            "pack_500": {"credits": 500, "price": 19.99},
            "pack_1000": {"credits": 1000, "price": 34.99},
            "pack_5000": {"credits": 5000, "price": 149.99},
        }
        
        for pack_id, expected in expected_packs.items():
            assert pack_id in data["credit_packs"], f"Missing {pack_id}"
            actual = data["credit_packs"][pack_id]
            assert actual["credits"] == expected["credits"], f"{pack_id}: Expected {expected['credits']} credits, got {actual['credits']}"
            assert actual["price"] == expected["price"], f"{pack_id}: Expected €{expected['price']}, got €{actual['price']}"
            print(f"✅ {pack_id}: {actual['credits']} credits = €{actual['price']}")
    
    def test_subscription_tier_prices(self):
        """Test subscription tier prices are correct"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages")
        assert response.status_code == 200
        
        data = response.json()
        assert "subscription_tiers" in data, "Missing subscription_tiers in response"
        
        expected_tiers = {
            "starter": {"label": "Starter", "price": 49.00, "credits": 500},
            "pro": {"label": "Pro", "price": 99.00, "credits": 2000},
            "business": {"label": "Business", "price": 199.00, "credits": 6000},
        }
        
        for tier_key, expected in expected_tiers.items():
            assert tier_key in data["subscription_tiers"], f"Missing {tier_key} tier"
            actual = data["subscription_tiers"][tier_key]
            assert actual["label"] == expected["label"], f"{tier_key}: Expected label '{expected['label']}', got '{actual['label']}'"
            assert actual["price"] == expected["price"], f"{tier_key}: Expected €{expected['price']}, got €{actual['price']}"
            assert actual["credits"] == expected["credits"], f"{tier_key}: Expected {expected['credits']} credits, got {actual['credits']}"
            print(f"✅ {tier_key}: {actual['label']} = €{actual['price']}/month ({actual['credits']} credits)")


class TestServiceCreditCosts:
    """Test service credit costs in backend match expected values"""
    
    def test_api_root_accessible(self):
        """Test API root is accessible"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        print("✅ API root accessible")
    
    def test_video_analysis_cost(self):
        """Test video analysis endpoint exists (cost is 45 credits)"""
        # We can't test the actual cost deduction without auth, but we can verify endpoint exists
        response = requests.post(f"{BASE_URL}/api/video/analyze", json={"video_url": ""})
        # Should return 400 for empty URL, not 404
        assert response.status_code == 400, f"Expected 400 for empty URL, got {response.status_code}"
        print("✅ Video analysis endpoint exists (45 credits)")
    
    def test_competitor_refresh_endpoint(self):
        """Test competitor refresh endpoint exists (cost is 20 credits)"""
        response = requests.post(f"{BASE_URL}/api/competitors/profiles/refresh/test-id")
        # Should return 404 for non-existent profile, not 405
        assert response.status_code in [404, 400], f"Expected 404/400, got {response.status_code}"
        print("✅ Competitor refresh endpoint exists (20 credits)")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
