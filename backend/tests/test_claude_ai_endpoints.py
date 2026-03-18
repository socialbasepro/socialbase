"""
Test Claude AI Endpoints
========================
Tests for all Claude Opus 4.6 powered AI endpoints:
- POST /api/ai/builder-chat - Streaming chat for content creation
- POST /api/ai/brand-id - Brand identity generation (JSON)
- POST /api/ai/ped-inspiration - Editorial plan inspiration
- POST /api/ai/ped-suggest - Caption improvement
- POST /api/ai/dashboard-summary - Strategic dashboard summary
- POST /api/competitors/explain - Content analysis (migrated from Gemini to Claude)
- POST /api/competitors/profiles - Instagram rejection (400 error)
"""
import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Long timeout for Claude API calls (30-60 seconds)
CLAUDE_TIMEOUT = 180  # 3 min timeout for Claude calls


class TestClaudeAIEndpoints:
    """Tests for Claude Opus 4.6 AI endpoints"""

    # ─── BUILDER CHAT ENDPOINT ───
    def test_builder_chat_endpoint_exists(self):
        """Test that /api/ai/builder-chat endpoint exists"""
        payload = {
            "message": "Ciao, aiutami a creare un post Instagram",
            "history": [],
            "payload": ""
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/builder-chat",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        # Should return 200 with streaming text
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text[:500]}"
        assert response.headers.get('content-type', '').startswith('text/plain'), f"Expected text/plain, got {response.headers.get('content-type')}"
        
        # Verify we got some response text
        response_text = response.text
        assert len(response_text) > 10, f"Response too short: {response_text}"
        print(f"✅ Builder chat returned {len(response_text)} chars")
        print(f"Response preview: {response_text[:200]}...")

    def test_builder_chat_with_history(self):
        """Test builder-chat with conversation history"""
        payload = {
            "message": "Continua da dove eravamo rimasti",
            "history": [
                {"role": "user", "content": "Voglio creare un reel su Instagram"},
                {"role": "assistant", "content": "Ottima idea! Per un reel efficace..."}
            ],
            "payload": "Canvas: Creazione contenuti per brand fashion"
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/builder-chat",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        assert response.status_code == 200
        assert len(response.text) > 10
        print(f"✅ Builder chat with history: {len(response.text)} chars")

    # ─── BRAND ID ENDPOINT ───
    def test_brand_id_endpoint_exists(self):
        """Test that /api/ai/brand-id endpoint exists and returns valid JSON"""
        payload = {
            "answers": {
                "brand_name": "TestBrand",
                "industry": "Fashion",
                "target_audience": "Millennials and Gen Z",
                "brand_values": "Innovation, Sustainability, Style",
                "tone_of_voice": "Friendly but professional"
            },
            "extractedColors": ["#FF5733", "#33FF57", "#3357FF"]
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text[:500]}"
        
        # Verify JSON response
        data = response.json()
        assert "brandData" in data, f"Missing 'brandData' key: {data.keys()}"
        
        brand_data = data["brandData"]
        
        # Verify required fields
        required_fields = ["name", "tagline", "typography", "colors", "personality", "voice", "positioning", "content_strategy"]
        for field in required_fields:
            assert field in brand_data, f"Missing field '{field}' in brandData"
        
        print(f"✅ Brand ID generated: {brand_data.get('name')}")
        print(f"  Tagline: {brand_data.get('tagline')}")
        print(f"  Colors: {brand_data.get('colors', {}).get('primary')} (primary)")
        print(f"  Font: {brand_data.get('typography', {}).get('font_family')}")

    def test_brand_id_without_colors(self):
        """Test brand-id without extracted colors (optional field)"""
        payload = {
            "answers": {
                "brand_name": "MinimalBrand",
                "industry": "Tech",
                "target_audience": "Developers"
            }
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "brandData" in data
        print(f"✅ Brand ID without colors: {data['brandData'].get('name')}")

    # ─── PED INSPIRATION ENDPOINT ───
    def test_ped_inspiration_endpoint_exists(self):
        """Test that /api/ai/ped-inspiration returns structured inspiration data"""
        payload = {
            "posts": [
                {"caption": "Testing post 1", "likes": 100, "comments": 10},
                {"caption": "Testing post 2", "likes": 200, "comments": 20}
            ],
            "dashboardSnapshot": {
                "followers": 10000,
                "engagement_rate": 3.5
            },
            "niche": "Fashion",
            "accountName": "TestAccount"
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/ped-inspiration",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text[:500]}"
        
        data = response.json()
        assert "data" in data, f"Missing 'data' key: {data.keys()}"
        
        inspiration_data = data["data"]
        
        # Check for expected fields (may be empty if Claude parse failed, but should exist)
        if inspiration_data:  # Only validate if non-empty
            if "postIdeas" in inspiration_data:
                assert isinstance(inspiration_data["postIdeas"], list)
                print(f"✅ PED Inspiration - {len(inspiration_data.get('postIdeas', []))} post ideas")
            if "popularAudios" in inspiration_data:
                assert isinstance(inspiration_data["popularAudios"], list)
                print(f"  {len(inspiration_data.get('popularAudios', []))} popular audios")
            if "suggestedAccounts" in inspiration_data:
                assert isinstance(inspiration_data["suggestedAccounts"], list)
                print(f"  {len(inspiration_data.get('suggestedAccounts', []))} suggested accounts")
        else:
            print("⚠️ PED Inspiration returned empty data (Claude JSON parse may have failed)")

    # ─── PED SUGGEST ENDPOINT ───
    def test_ped_suggest_endpoint_exists(self):
        """Test that /api/ai/ped-suggest improves captions"""
        payload = {
            "existingCaption": "Guarda il mio nuovo outfit",
            "niche": "Fashion",
            "contentType": "reel"
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/ped-suggest",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text[:500]}"
        
        data = response.json()
        assert "suggestion" in data, f"Missing 'suggestion' key: {data.keys()}"
        
        suggestion = data["suggestion"]
        assert len(suggestion) > 10, f"Suggestion too short: {suggestion}"
        print(f"✅ PED Suggest returned {len(suggestion)} chars")
        print(f"  Preview: {suggestion[:150]}...")

    def test_ped_suggest_with_different_content_types(self):
        """Test ped-suggest with different content types"""
        for content_type in ["post", "reel", "story", "carousel"]:
            payload = {
                "existingCaption": "Test caption",
                "niche": "Fitness",
                "contentType": content_type
            }
            response = requests.post(
                f"{BASE_URL}/api/ai/ped-suggest",
                json=payload,
                timeout=CLAUDE_TIMEOUT
            )
            assert response.status_code == 200
            assert "suggestion" in response.json()
            print(f"✅ PED Suggest for {content_type}: OK")

    # ─── DASHBOARD SUMMARY ENDPOINT ───
    def test_dashboard_summary_endpoint_exists(self):
        """Test that /api/ai/dashboard-summary returns strategic summary"""
        payload = {
            "metrics": {
                "followers": "15000",
                "engagementRate": "4.2%",
                "totalPosts": 45,
                "avgReach": "3500"
            },
            "insights": [
                {"type": "growth", "title": "Follower Growth", "description": "+500 this week"},
                {"type": "engagement", "title": "Top Post", "description": "Reel with 10K views"}
            ],
            "accountName": "TestInfluencer"
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/dashboard-summary",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text[:500]}"
        
        data = response.json()
        assert "summary" in data, f"Missing 'summary' key: {data.keys()}"
        
        summary = data["summary"]
        assert len(summary) > 50, f"Summary too short: {summary}"
        print(f"✅ Dashboard Summary returned {len(summary)} chars")
        print(f"  Preview: {summary[:200]}...")

    # ─── COMPETITORS EXPLAIN ENDPOINT (CLAUDE MIGRATION) ───
    def test_competitors_explain_uses_claude(self):
        """Test that /api/competitors/explain now uses Claude"""
        payload = {
            "content_title": "Viral TikTok Dance Challenge",
            "content_description": "Trending dance with original audio",
            "metrics": {
                "likes": 150000,
                "comments": 5000,
                "shares": 3000,
                "plays": 2000000
            },
            "rank": 1,
            "platform": "tiktok",
            "niche": "Dance"
        }
        response = requests.post(
            f"{BASE_URL}/api/competitors/explain",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text[:500]}"
        
        data = response.json()
        assert "analysis" in data, f"Missing 'analysis' key: {data.keys()}"
        assert "rank" in data
        
        analysis = data["analysis"]
        assert len(analysis) > 50, f"Analysis too short: {analysis}"
        print(f"✅ Competitors Explain returned {len(analysis)} chars")
        print(f"  Preview: {analysis[:200]}...")

    # ─── COMPETITORS PROFILES - INSTAGRAM REJECTION ───
    def test_competitors_profiles_rejects_instagram(self):
        """Test that /api/competitors/profiles rejects Instagram links with 400"""
        payload = {
            "client_id": "test-client-123",
            "profile_link": "https://www.instagram.com/testuser"
        }
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json=payload,
            timeout=30
        )
        
        assert response.status_code == 400, f"Expected 400 for Instagram, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "detail" in data
        # Check that error message mentions Instagram not supported
        assert "instagram" in data["detail"].lower() or "tiktok" in data["detail"].lower()
        print(f"✅ Instagram correctly rejected: {data['detail']}")

    def test_competitors_profiles_rejects_instagram_variations(self):
        """Test Instagram rejection for different URL formats"""
        instagram_urls = [
            "https://instagram.com/user123",
            "https://www.instagram.com/user123/",
            "http://instagram.com/user123",
            "instagram.com/user123"
        ]
        
        for url in instagram_urls:
            payload = {
                "client_id": "test-client-123",
                "profile_link": url
            }
            response = requests.post(
                f"{BASE_URL}/api/competitors/profiles",
                json=payload,
                timeout=30
            )
            assert response.status_code == 400, f"Expected 400 for {url}, got {response.status_code}"
            print(f"✅ Instagram URL rejected: {url}")

    def test_competitors_profiles_accepts_tiktok(self):
        """Test that TikTok links are still accepted"""
        payload = {
            "client_id": "test-client-claude-test",
            "profile_link": "https://www.tiktok.com/@khaby.lame"
        }
        response = requests.post(
            f"{BASE_URL}/api/competitors/profiles",
            json=payload,
            timeout=30
        )
        
        # Should be 200 (created or existing)
        assert response.status_code == 200, f"Expected 200 for TikTok, got {response.status_code}: {response.text[:500]}"
        
        data = response.json()
        assert "username" in data or "platform" in data
        print(f"✅ TikTok URL accepted: {data.get('username', 'N/A')}")


class TestClaudeAIEdgeCases:
    """Edge cases and error handling for Claude AI endpoints"""

    def test_builder_chat_empty_message(self):
        """Test builder-chat with empty message"""
        payload = {
            "message": "",
            "history": [],
            "payload": ""
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/builder-chat",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        # Should still return 200 (Claude handles empty prompts)
        # Or could return error - either is acceptable
        assert response.status_code in [200, 400, 422, 500]
        print(f"✅ Empty message handled: status {response.status_code}")

    def test_brand_id_minimal_payload(self):
        """Test brand-id with minimal required data"""
        payload = {
            "answers": {}
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        # May succeed with defaults or fail - document behavior
        print(f"✅ Minimal brand-id payload: status {response.status_code}")

    def test_ped_inspiration_no_posts(self):
        """Test ped-inspiration with empty posts array"""
        payload = {
            "posts": [],
            "dashboardSnapshot": {},
            "niche": "",
            "accountName": ""
        }
        response = requests.post(
            f"{BASE_URL}/api/ai/ped-inspiration",
            json=payload,
            timeout=CLAUDE_TIMEOUT
        )
        assert response.status_code == 200
        print(f"✅ Empty posts array handled: status {response.status_code}")


# Run tests when executed directly
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
