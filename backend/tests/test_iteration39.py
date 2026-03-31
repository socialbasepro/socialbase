"""
Iteration 39 Backend Tests - Brand Profile, AI Endpoints, Color Scheme
Tests for:
- GET /api/brand-profile/{client_id}
- PUT /api/brand-profile/{client_id}
- POST /api/ai/brand-recommendations
- POST /api/ai/ped-rewrite
"""
import pytest
import requests
import os
import json
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

class TestBrandProfileEndpoints:
    """Brand Profile API tests"""
    
    def test_get_brand_profile_returns_structure(self):
        """GET /api/brand-profile/{client_id} returns expected structure"""
        # Use a test client ID
        client_id = "test-brand-1"
        response = requests.get(f"{BASE_URL}/api/brand-profile/{client_id}")
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        # Verify response structure
        assert "profile" in data, "Response should have 'profile' key"
        assert "stats" in data, "Response should have 'stats' key"
        
        # Verify stats structure
        stats = data["stats"]
        assert "posts_count" in stats, "Stats should have posts_count"
        assert "projects_count" in stats, "Stats should have projects_count"
        assert "competitors_count" in stats, "Stats should have competitors_count"
        assert "video_analyses" in stats, "Stats should have video_analyses"
        
        print(f"Brand profile response: {json.dumps(data, indent=2)[:500]}")
    
    def test_put_brand_profile_saves_data(self):
        """PUT /api/brand-profile/{client_id} saves brand info"""
        client_id = "test-brand-1"
        
        # Update brand profile
        update_data = {
            "brand_name": "TEST_Brand_Iteration39",
            "brand_birth": "2024-01-01",
            "brand_description": "Test brand for iteration 39 testing",
            "brand_niche": "Social Media Marketing",
            "target_audience": "Small businesses",
            "tone_of_voice": "Professional, friendly",
            "goals": "Increase engagement"
        }
        
        response = requests.put(
            f"{BASE_URL}/api/brand-profile/{client_id}",
            json=update_data,
            headers={"Content-Type": "application/json"}
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        assert data.get("status") == "ok", "Response should have status: ok"
        
        # Verify data was saved by fetching it again
        get_response = requests.get(f"{BASE_URL}/api/brand-profile/{client_id}")
        assert get_response.status_code == 200
        
        profile = get_response.json().get("profile", {})
        assert profile.get("brand_name") == "TEST_Brand_Iteration39", "Brand name should be saved"
        assert profile.get("brand_niche") == "Social Media Marketing", "Brand niche should be saved"
        
        print(f"Brand profile saved and verified: {profile.get('brand_name')}")


class TestAIEndpoints:
    """AI API tests - brand-recommendations and ped-rewrite"""
    
    def test_brand_recommendations_returns_json(self):
        """POST /api/ai/brand-recommendations returns JSON with score and recommendations"""
        payload = {
            "brand_profile": {
                "brand_name": "Test Brand",
                "brand_niche": "Fashion",
                "brand_description": "A test fashion brand",
                "target_audience": "Young adults 18-35",
                "tone_of_voice": "Trendy, casual",
                "goals": "Increase followers"
            },
            "stats": {
                "posts_count": 10,
                "projects_count": 2,
                "competitors_count": 5,
                "video_analyses": 8
            },
            "social_data": {
                "tiktok": {"username": "testbrand", "platform": "tiktok", "connected": True}
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-recommendations",
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=60  # AI calls can take time
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text[:200]}"
        
        data = response.json()
        
        # Verify response structure
        assert "score" in data, "Response should have 'score'"
        assert "recommendations" in data, "Response should have 'recommendations'"
        assert isinstance(data["score"], (int, float)), "Score should be a number"
        assert isinstance(data["recommendations"], list), "Recommendations should be a list"
        
        # Verify score is in valid range
        assert 0 <= data["score"] <= 100, f"Score should be 0-100, got {data['score']}"
        
        # Verify recommendations structure if present
        if len(data["recommendations"]) > 0:
            rec = data["recommendations"][0]
            assert "title" in rec, "Recommendation should have title"
            assert "description" in rec, "Recommendation should have description"
            assert "priority" in rec, "Recommendation should have priority"
            assert "category" in rec, "Recommendation should have category"
        
        print(f"AI recommendations: score={data['score']}, count={len(data['recommendations'])}")
    
    def test_ped_rewrite_returns_streamed_content(self):
        """POST /api/ai/ped-rewrite returns streamed AI content"""
        payload = {
            "video_data": {
                "description": "Video about morning routine",
                "hook": "Ecco la mia routine mattutina",
                "cuts": ["Sveglia alle 6", "Colazione sana", "Allenamento"],
                "cta": "Seguimi per altri consigli",
                "hashtags": "#routine #morning #lifestyle",
                "music": "Trending sound"
            },
            "brand_profile": {
                "brand_name": "FitLife",
                "brand_niche": "Fitness",
                "brand_description": "Fitness coaching brand",
                "target_audience": "Fitness enthusiasts",
                "tone_of_voice": "Motivational, energetic",
                "goals": "Sell coaching programs"
            },
            "client_id": "test-brand-1"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/ped-rewrite",
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=60,
            stream=True
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Read streamed content
        content = ""
        for chunk in response.iter_content(chunk_size=100, decode_unicode=True):
            if chunk:
                content += chunk
        
        assert len(content) > 50, f"Response should have substantial content, got {len(content)} chars"
        
        # Verify it contains expected structure elements
        content_lower = content.lower()
        has_structure = any(word in content_lower for word in ["hook", "taglio", "cta", "hashtag"])
        assert has_structure, "Response should contain video structure elements"
        
        print(f"PED rewrite response length: {len(content)} chars")
        print(f"First 300 chars: {content[:300]}")


class TestHealthAndBasics:
    """Basic health checks"""
    
    def test_api_health(self):
        """API is accessible"""
        response = requests.get(f"{BASE_URL}/api/")
        # May return 404 for root, but should be accessible
        assert response.status_code in [200, 404, 405], f"API should be accessible, got {response.status_code}"
        print(f"API health check: {response.status_code}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
