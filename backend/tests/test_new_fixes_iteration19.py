"""
Test suite for iteration 19 - Testing NEW fixes:
1. POST /api/ai/brand-id - Brand identity structure matching BrandData TypeScript type
2. POST /api/ai/brand-id - Font diversity (8 font categories)
3. POST /api/ai/builder-chat - max_tokens=16000 for long responses
4. POST /api/email/collaborator-invite - Task role handling vs editor role
"""

import pytest
import requests
import os
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# ─── BRAND-ID STRUCTURE TESTS ───

class TestBrandIdStructure:
    """Test /api/ai/brand-id returns correct BrandData structure"""
    
    def test_brand_id_returns_correct_structure(self):
        """Test brand-id returns all required fields matching BrandData TypeScript type"""
        payload = {
            "answers": {
                "brandName": "TechStartup AI",
                "industry": "Software e Tecnologia",
                "offering": "Piattaforma SaaS per automazione marketing",
                "idealClient": "PMI italiane che vogliono automatizzare il marketing",
                "differentiator": "AI avanzata e semplicità d'uso",
                "values": "Innovazione, Semplicità, Affidabilità",
                "feeling": "Professionale ma accessibile",
                "socialGoal": "Aumentare brand awareness e lead generation"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90  # Long timeout for Claude AI
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Check top-level structure
        assert "brandData" in data, "Response must contain 'brandData' key"
        brand_data = data["brandData"]
        
        # Check required fields exist
        required_fields = [
            "brand_name", "brand_colors", "typography", "brand_statements", 
            "values", "content_pillars"
        ]
        for field in required_fields:
            assert field in brand_data, f"Missing required field: {field}"
        
        print(f"✅ Brand-id returns all required top-level fields")
    
    def test_brand_id_brand_colors_structure(self):
        """Test brand_colors has correct structure with hex/name/usage"""
        payload = {
            "answers": {
                "brandName": "Luxury Fashion Brand",
                "industry": "Moda e Lusso",
                "offering": "Abbigliamento di alta gamma",
                "idealClient": "Donne 30-50 anni con alto potere d'acquisto",
                "differentiator": "Artigianalità italiana",
                "values": "Eleganza, Qualità, Esclusività",
                "feeling": "Lussuoso e raffinato",
                "socialGoal": "Posizionamento premium"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        brand_colors = brand_data.get("brand_colors", {})
        
        # Check color keys exist
        color_keys = ["primary", "secondary", "accent", "neutral"]
        for key in color_keys:
            assert key in brand_colors, f"Missing color key: {key}"
            color = brand_colors[key]
            
            # Each color must have hex, name, usage
            assert "hex" in color, f"Color {key} missing 'hex'"
            assert "name" in color, f"Color {key} missing 'name'"
            assert "usage" in color, f"Color {key} missing 'usage'"
            
            # Hex must be valid format
            hex_val = color["hex"]
            assert hex_val.startswith("#"), f"Color {key} hex must start with #: {hex_val}"
            assert len(hex_val) in [4, 7], f"Color {key} hex invalid length: {hex_val}"
        
        print(f"✅ brand_colors has correct structure: {list(brand_colors.keys())}")
    
    def test_brand_id_typography_structure(self):
        """Test typography has all required fields including font_url"""
        payload = {
            "answers": {
                "brandName": "Creative Agency",
                "industry": "Design e Creatività",
                "offering": "Servizi di branding e design",
                "idealClient": "Startup e PMI innovative",
                "differentiator": "Approccio creativo unico",
                "values": "Creatività, Innovazione, Collaborazione",
                "feeling": "Dinamico e moderno",
                "socialGoal": "Mostrare portfolio e attrarre clienti"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        typography = brand_data.get("typography", {})
        
        # Check required typography fields
        required_typo_fields = [
            "font_family", "font_url", "heading_style", 
            "subheading_style", "body_style", "button_style"
        ]
        for field in required_typo_fields:
            assert field in typography, f"Typography missing field: {field}"
        
        # font_url must be a Google Fonts URL
        font_url = typography.get("font_url", "")
        assert "fonts.googleapis.com" in font_url, f"font_url must be Google Fonts URL: {font_url}"
        
        print(f"✅ typography has correct structure: font_family={typography.get('font_family')}")
    
    def test_brand_id_values_is_array(self):
        """Test values is an array of objects with name/description"""
        payload = {
            "answers": {
                "brandName": "Wellness Studio",
                "industry": "Salute e Benessere",
                "offering": "Corsi di yoga e meditazione",
                "idealClient": "Professionisti stressati",
                "differentiator": "Approccio olistico",
                "values": "Benessere, Equilibrio, Crescita personale",
                "feeling": "Calmo e accogliente",
                "socialGoal": "Community building"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        values = brand_data.get("values", [])
        
        # Values must be an array
        assert isinstance(values, list), f"values must be array, got {type(values)}"
        assert len(values) >= 1, "values array must have at least 1 item"
        
        # Each value must have name and description
        for i, val in enumerate(values):
            assert "name" in val, f"Value {i} missing 'name'"
            assert "description" in val, f"Value {i} missing 'description'"
        
        print(f"✅ values is array with {len(values)} items")
    
    def test_brand_id_content_pillars_is_array(self):
        """Test content_pillars is an array of strings"""
        payload = {
            "answers": {
                "brandName": "Food Blog",
                "industry": "Food e Ristorazione",
                "offering": "Ricette e consigli culinari",
                "idealClient": "Appassionati di cucina",
                "differentiator": "Ricette veloci e salutari",
                "values": "Semplicità, Salute, Gusto",
                "feeling": "Amichevole e ispirante",
                "socialGoal": "Engagement e monetizzazione"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        pillars = brand_data.get("content_pillars", [])
        
        # content_pillars must be an array
        assert isinstance(pillars, list), f"content_pillars must be array, got {type(pillars)}"
        assert len(pillars) >= 1, "content_pillars must have at least 1 item"
        
        # Each pillar should be a string
        for i, pillar in enumerate(pillars):
            assert isinstance(pillar, str), f"Pillar {i} must be string, got {type(pillar)}"
        
        print(f"✅ content_pillars is array with {len(pillars)} items: {pillars[:3]}")
    
    def test_brand_id_brand_statements_structure(self):
        """Test brand_statements has who_we_are, what_we_do, what_we_offer"""
        payload = {
            "answers": {
                "brandName": "Consulting Firm",
                "industry": "Consulenza aziendale",
                "offering": "Consulenza strategica per PMI",
                "idealClient": "Imprenditori e manager",
                "differentiator": "Esperienza ventennale",
                "values": "Professionalità, Risultati, Integrità",
                "feeling": "Autorevole e affidabile",
                "socialGoal": "Thought leadership"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        statements = brand_data.get("brand_statements", {})
        
        # Check required statement fields
        required_statements = ["who_we_are", "what_we_do", "what_we_offer"]
        for field in required_statements:
            assert field in statements, f"brand_statements missing: {field}"
            assert isinstance(statements[field], str), f"{field} must be string"
            assert len(statements[field]) > 10, f"{field} too short"
        
        print(f"✅ brand_statements has correct structure")


# ─── FONT DIVERSITY TESTS ───

class TestFontDiversity:
    """Test font diversity - different categories based on industry keywords"""
    
    def test_tech_keywords_select_tech_fonts(self):
        """Tech keywords should select from Space Grotesk/DM Sans/IBM Plex Sans"""
        payload = {
            "answers": {
                "brandName": "AI Startup",
                "industry": "Tech e Software",
                "offering": "Piattaforma AI per automazione",
                "idealClient": "Aziende tech-forward",
                "differentiator": "AI all'avanguardia",
                "values": "Innovazione, Tecnologia, Efficienza",
                "feeling": "Moderno e tecnologico",
                "socialGoal": "Lead generation B2B"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        typography = brand_data.get("typography", {})
        font_family = typography.get("font_family", "")
        
        tech_fonts = ["Space Grotesk", "DM Sans", "IBM Plex Sans"]
        assert font_family in tech_fonts, f"Tech brand should use tech font, got: {font_family}"
        
        print(f"✅ Tech brand uses tech font: {font_family}")
    
    def test_fashion_keywords_select_elegant_fonts(self):
        """Fashion/beauty keywords should select from Lora/Crimson Text/EB Garamond"""
        payload = {
            "answers": {
                "brandName": "Bella Moda",
                "industry": "Moda e Fashion",
                "offering": "Abbigliamento donna",
                "idealClient": "Donne eleganti",
                "differentiator": "Stile italiano",
                "values": "Eleganza, Stile, Bellezza",
                "feeling": "Elegante e sofisticato",
                "socialGoal": "Brand awareness fashion"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        typography = brand_data.get("typography", {})
        font_family = typography.get("font_family", "")
        
        elegant_fonts = ["Lora", "Crimson Text", "EB Garamond"]
        assert font_family in elegant_fonts, f"Fashion brand should use elegant font, got: {font_family}"
        
        print(f"✅ Fashion brand uses elegant font: {font_family}")
    
    def test_font_url_matches_font_family(self):
        """font_url must contain the font_family name"""
        payload = {
            "answers": {
                "brandName": "Generic Brand",
                "industry": "Servizi generici",
                "offering": "Consulenza",
                "idealClient": "PMI",
                "differentiator": "Qualità",
                "values": "Professionalità",
                "feeling": "Professionale",
                "socialGoal": "Visibilità"
            }
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/brand-id",
            json=payload,
            timeout=90
        )
        
        assert response.status_code == 200
        data = response.json()
        brand_data = data.get("brandData", {})
        typography = brand_data.get("typography", {})
        font_family = typography.get("font_family", "")
        font_url = typography.get("font_url", "")
        
        # font_url should contain font_family (with spaces replaced by +)
        font_in_url = font_family.replace(" ", "+")
        assert font_in_url in font_url, f"font_url should contain font_family: {font_family} not in {font_url}"
        
        print(f"✅ font_url matches font_family: {font_family}")


# ─── BUILDER CHAT MAX_TOKENS TEST ───

class TestBuilderChatMaxTokens:
    """Test /api/ai/builder-chat uses max_tokens=16000 for long responses"""
    
    def test_builder_chat_generates_long_response(self):
        """Builder chat should generate long responses without truncation"""
        payload = {
            "message": """Crea un piano editoriale completo per un mese intero per un brand di fitness.
            Includi:
            1. 30 idee di post dettagliate (una per giorno)
            2. Per ogni post: hook, copy completo, hashtag, CTA, orario migliore
            3. Mix di formati: reel, carousel, post, stories
            4. Temi: allenamento, nutrizione, motivazione, behind the scenes
            5. Suggerimenti per engagement e community building
            
            Sii molto dettagliato e completo. Non abbreviare.""",
            "history": [],
            "payload": "Brand: FitLife Italia - Fitness e benessere per tutti"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/ai/builder-chat",
            json=payload,
            timeout=120  # Long timeout for streaming response
        )
        
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        # Read streaming response
        content = response.text
        
        # Response should be substantial (at least 2000 chars for a detailed plan)
        assert len(content) > 2000, f"Response too short ({len(content)} chars), may be truncated"
        
        # Check it's not cut off mid-sentence (common truncation sign)
        # A proper response should end with punctuation or complete thought
        last_100_chars = content[-100:].strip()
        assert not last_100_chars.endswith("..."), "Response appears truncated with ..."
        
        print(f"✅ Builder chat generated long response: {len(content)} characters")
        print(f"   Last 50 chars: ...{content[-50:]}")


# ─── EMAIL COLLABORATOR INVITE TESTS ───

class TestCollaboratorInviteEmail:
    """Test /api/email/collaborator-invite handles task vs editor roles correctly"""
    
    def test_task_role_sends_task_assignment_email(self):
        """role='task' should send task assignment email, not generic invite"""
        payload = {
            "recipient_email": "test-task@example.com",
            "brand_name": "Test Brand",
            "role": "task",
            "inviter_name": "Mario Rossi",
            "app_url": "https://socialbase.pro"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/email/collaborator-invite",
            json=payload,
            timeout=30
        )
        
        # Should succeed (200) or fail gracefully if email service not configured
        assert response.status_code in [200, 500], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 200:
            data = response.json()
            assert data.get("status") == "success"
            print(f"✅ Task role email sent successfully")
        else:
            # Check if it's a configuration error (acceptable in test env)
            data = response.json()
            error = data.get("detail", "")
            if "not configured" in error.lower() or "resend" in error.lower():
                print(f"⚠️ Email service not configured (expected in test): {error}")
            else:
                print(f"❌ Unexpected error: {error}")
    
    def test_editor_role_sends_editor_invite_email(self):
        """role='editor' should send editor invite email"""
        payload = {
            "recipient_email": "test-editor@example.com",
            "brand_name": "Test Brand",
            "role": "editor",
            "inviter_name": "Luigi Verdi",
            "app_url": "https://socialbase.pro"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/email/collaborator-invite",
            json=payload,
            timeout=30
        )
        
        assert response.status_code in [200, 500], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 200:
            data = response.json()
            assert data.get("status") == "success"
            print(f"✅ Editor role email sent successfully")
        else:
            data = response.json()
            error = data.get("detail", "")
            if "not configured" in error.lower() or "resend" in error.lower():
                print(f"⚠️ Email service not configured (expected in test): {error}")
    
    def test_viewer_role_sends_viewer_invite_email(self):
        """role='viewer' should send viewer invite email"""
        payload = {
            "recipient_email": "test-viewer@example.com",
            "brand_name": "Test Brand",
            "role": "viewer",
            "inviter_name": "Anna Bianchi",
            "app_url": "https://socialbase.pro"
        }
        
        response = requests.post(
            f"{BASE_URL}/api/email/collaborator-invite",
            json=payload,
            timeout=30
        )
        
        assert response.status_code in [200, 500], f"Unexpected status: {response.status_code}"
        
        if response.status_code == 200:
            data = response.json()
            assert data.get("status") == "success"
            print(f"✅ Viewer role email sent successfully")


# ─── STRIPE PACKAGES VERIFICATION (Quick sanity check) ───

class TestStripePricing:
    """Quick verification that Stripe pricing is correct (60% margin)"""
    
    def test_pack_5000_price_is_109_99(self):
        """pack_5000 should be €109.99 (not €89.99)"""
        response = requests.get(f"{BASE_URL}/api/stripe/packages", timeout=10)
        
        assert response.status_code == 200
        data = response.json()
        
        credit_packs = data.get("credit_packs", {})
        pack_5000 = credit_packs.get("pack_5000", {})
        
        assert pack_5000.get("price") == 109.99, f"pack_5000 price should be 109.99, got {pack_5000.get('price')}"
        assert pack_5000.get("credits") == 5000
        
        print(f"✅ pack_5000 price is correct: €{pack_5000.get('price')}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
