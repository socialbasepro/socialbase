"""
Email service for SocialBase using Resend
Handles all transactional emails: signup, verification, password reset, etc.
"""

import os
import asyncio
import logging
import resend
from typing import Optional
from pydantic import BaseModel, EmailStr

logger = logging.getLogger(__name__)

# Initialize Resend
resend.api_key = os.environ.get("RESEND_API_KEY", "")
SENDER_EMAIL = os.environ.get("SENDER_EMAIL", "Socialbase <onboarding@resend.dev>")
SITE_URL = os.environ.get("SITE_URL", "https://socialbase.pro")
SITE_NAME = "Socialbase"

# Email request models
class EmailRequest(BaseModel):
    recipient_email: EmailStr
    subject: str
    html_content: str

class WelcomeEmailRequest(BaseModel):
    recipient_email: EmailStr
    full_name: str
    confirmation_url: Optional[str] = None

class PasswordResetRequest(BaseModel):
    recipient_email: EmailStr
    reset_url: str

class EmailChangeRequest(BaseModel):
    recipient_email: EmailStr
    new_email: EmailStr
    confirmation_url: str

class AccountDeletedRequest(BaseModel):
    recipient_email: EmailStr
    full_name: str

class NotificationEmailRequest(BaseModel):
    recipient_email: EmailStr
    subject: str
    title: str
    message: str
    action_url: Optional[str] = None
    action_text: Optional[str] = None

# New models for Collaborators and Affiliates
class CollaboratorInviteRequest(BaseModel):
    recipient_email: EmailStr
    brand_name: str
    role: str
    inviter_name: Optional[str] = None
    app_url: Optional[str] = None

class PEDNotificationRequest(BaseModel):
    emails: list[EmailStr]
    brand_name: str
    ped_url: str

class AffiliatePayoutRequest(BaseModel):
    recipient_email: EmailStr
    amount: float
    status: str  # "requested", "approved", "paid"
    paypal_email: Optional[str] = None

class AffiliateNewReferralRequest(BaseModel):
    recipient_email: EmailStr
    referred_email: str
    referral_status: str  # "registered", "converted"
    action_text: Optional[str] = None


# Base email template with dark theme matching the app
def get_base_template(content: str, preview_text: str = "") -> str:
    return f'''
<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{SITE_NAME}</title>
    <!--[if mso]>
    <style type="text/css">
        table {{border-collapse: collapse;}}
        .button {{padding: 12px 24px !important;}}
    </style>
    <![endif]-->
</head>
<body style="margin: 0; padding: 0; background-color: #000000; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
    <div style="display: none; max-height: 0; overflow: hidden;">{preview_text}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color: #000000;">
        <tr>
            <td align="center" style="padding: 40px 20px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 520px; background-color: #16181C; border-radius: 16px; border: 1px solid #2F3336;">
                    <!-- Header -->
                    <tr>
                        <td align="center" style="padding: 32px 32px 24px;">
                            <img src="https://socialbase.pro/socialbase-logo.png" alt="{SITE_NAME}" width="40" height="40" style="display: block;" />
                            <h1 style="margin: 16px 0 0; font-size: 24px; font-weight: 700; color: #F7F9F9; letter-spacing: -0.5px;">{SITE_NAME}</h1>
                        </td>
                    </tr>
                    <!-- Content -->
                    <tr>
                        <td style="padding: 0 32px 32px;">
                            {content}
                        </td>
                    </tr>
                    <!-- Footer -->
                    <tr>
                        <td style="padding: 24px 32px; border-top: 1px solid #2F3336;">
                            <p style="margin: 0; font-size: 12px; color: #71767B; text-align: center;">
                                © 2024 {SITE_NAME}. Tutti i diritti riservati.
                            </p>
                            <p style="margin: 8px 0 0; font-size: 11px; color: #71767B; text-align: center;">
                                Ricevi questa email perché sei registrato su {SITE_NAME}.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
'''


def get_button_html(text: str, url: str) -> str:
    return f'''
    <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 24px 0;">
        <tr>
            <td align="center" style="background-color: #1D9BF0; border-radius: 9999px;">
                <a href="{url}" target="_blank" style="display: inline-block; padding: 14px 32px; font-size: 15px; font-weight: 600; color: #FFFFFF; text-decoration: none;">
                    {text}
                </a>
            </td>
        </tr>
    </table>
    '''


# Email templates
def get_welcome_email(full_name: str, confirmation_url: Optional[str] = None) -> str:
    name = full_name or "Utente"
    button = get_button_html("Conferma Email", confirmation_url) if confirmation_url else ""
    confirm_text = f'''
        <p style="margin: 0 0 8px; font-size: 15px; color: #F7F9F9; line-height: 1.6;">
            Per completare la registrazione, conferma il tuo indirizzo email cliccando il pulsante qui sotto:
        </p>
        {button}
    ''' if confirmation_url else ""
    
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Benvenuto su {SITE_NAME}, {name}! 🎉
        </h2>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Siamo entusiasti di averti con noi! {SITE_NAME} ti aiuterà a gestire i tuoi social media come un vero professionista.
        </p>
        {confirm_text}
        <p style="margin: 24px 0 0; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Ecco cosa puoi fare subito:
        </p>
        <ul style="margin: 12px 0; padding-left: 20px; color: #E7E9EA; font-size: 14px; line-height: 1.8;">
            <li>Collega i tuoi account social (TikTok, Instagram, YouTube)</li>
            <li>Crea il tuo primo progetto brand</li>
            <li>Pianifica i tuoi contenuti con il PED</li>
            <li>Analizza le tue performance con la Dashboard</li>
        </ul>
        <p style="margin: 16px 0 0; font-size: 14px; color: #71767B;">
            Se non hai creato tu questo account, puoi ignorare questa email.
        </p>
    '''
    return get_base_template(content, f"Benvenuto su {SITE_NAME}!")


def get_email_confirmation(confirmation_url: str) -> str:
    button = get_button_html("Conferma Email", confirmation_url)
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Conferma il tuo indirizzo email
        </h2>
        <p style="margin: 0 0 8px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Clicca il pulsante qui sotto per confermare il tuo indirizzo email e completare la registrazione:
        </p>
        {button}
        <p style="margin: 0; font-size: 13px; color: #71767B; line-height: 1.6;">
            Oppure copia e incolla questo link nel tuo browser:<br/>
            <a href="{confirmation_url}" style="color: #1D9BF0; word-break: break-all;">{confirmation_url}</a>
        </p>
        <p style="margin: 24px 0 0; font-size: 14px; color: #71767B;">
            Se non hai richiesto questa email, puoi ignorarla in sicurezza.
        </p>
    '''
    return get_base_template(content, "Conferma il tuo indirizzo email")


def get_password_reset_email(reset_url: str) -> str:
    button = get_button_html("Reimposta Password", reset_url)
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Reimposta la tua password
        </h2>
        <p style="margin: 0 0 8px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Hai richiesto di reimpostare la password del tuo account {SITE_NAME}. Clicca il pulsante qui sotto per procedere:
        </p>
        {button}
        <p style="margin: 0; font-size: 13px; color: #71767B; line-height: 1.6;">
            Oppure copia e incolla questo link nel tuo browser:<br/>
            <a href="{reset_url}" style="color: #1D9BF0; word-break: break-all;">{reset_url}</a>
        </p>
        <p style="margin: 24px 0 0; font-size: 14px; color: #71767B;">
            Questo link scadrà tra 1 ora. Se non hai richiesto il reset della password, ignora questa email.
        </p>
    '''
    return get_base_template(content, "Reimposta la tua password")


def get_email_change_email(new_email: str, confirmation_url: str) -> str:
    button = get_button_html("Conferma Nuovo Indirizzo", confirmation_url)
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Conferma il cambio email
        </h2>
        <p style="margin: 0 0 8px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Hai richiesto di cambiare il tuo indirizzo email in:
        </p>
        <p style="margin: 0 0 16px; padding: 12px 16px; background-color: #202327; border-radius: 8px; font-size: 15px; color: #1D9BF0; font-weight: 500;">
            {new_email}
        </p>
        <p style="margin: 0 0 8px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Clicca il pulsante qui sotto per confermare il cambio:
        </p>
        {button}
        <p style="margin: 24px 0 0; font-size: 14px; color: #71767B;">
            Se non hai richiesto questo cambio, contattaci immediatamente.
        </p>
    '''
    return get_base_template(content, "Conferma il cambio email")


def get_account_deleted_email(full_name: str) -> str:
    name = full_name or "Utente"
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Account eliminato
        </h2>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Ciao {name}, confermiamo che il tuo account {SITE_NAME} è stato eliminato con successo.
        </p>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Tutti i tuoi dati sono stati rimossi dai nostri sistemi. Ci dispiace vederti andare!
        </p>
        <p style="margin: 0; font-size: 14px; color: #71767B;">
            Se desideri tornare in futuro, sarai sempre il benvenuto. Grazie per aver usato {SITE_NAME}.
        </p>
    '''
    return get_base_template(content, "Il tuo account è stato eliminato")


def get_notification_email(title: str, message: str, action_url: Optional[str] = None, action_text: Optional[str] = None) -> str:
    button = get_button_html(action_text or "Vai a Socialbase", action_url) if action_url else ""
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            {title}
        </h2>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            {message}
        </p>
        {button}
    '''
    return get_base_template(content, title)


# ─── COLLABORATOR EMAIL TEMPLATES ───

def get_collaborator_invite_email(brand_name: str, role: str, inviter_name: Optional[str], app_url: str) -> str:
    if role == "editor":
        role_label = "modificare i contenuti"
    elif role == "task":
        role_label = "gestire le task assegnate"
    else:
        role_label = "visualizzare i contenuti"
    
    if role == "task":
        inviter_text = f"<strong>{inviter_name}</strong> ti ha assegnato una task" if inviter_name else "Ti è stata assegnata una task"
        heading = "Nuova task assegnata!"
        description = f"{inviter_text} sul brand <strong style=\"color: #1D9BF0;\">{brand_name}</strong>."
        role_box = f'''
            <p style="margin: 0; font-size: 14px; color: #71767B;">
                Tipo: <strong style="color: #E7E9EA;">Task assegnata</strong>
            </p>
        '''
    else:
        inviter_text = f"<strong>{inviter_name}</strong> ti ha invitato" if inviter_name else "Sei stato invitato"
        heading = "Sei stato invitato!"
        description = f"{inviter_text} a collaborare sul brand <strong style=\"color: #1D9BF0;\">{brand_name}</strong>."
        role_box = f'''
            <p style="margin: 0; font-size: 14px; color: #71767B;">
                Ruolo assegnato: <strong style="color: #E7E9EA;">Può {role_label}</strong>
            </p>
        '''
    
    button = get_button_html("Accedi a Socialbase", f"{app_url}/auth")
    
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            {heading}
        </h2>
        <p style="margin: 0 0 8px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            {description}
        </p>
        <div style="margin: 16px 0; padding: 12px 16px; background-color: #202327; border-radius: 8px;">
            {role_box}
        </div>
        {button}
        <p style="margin: 24px 0 0; font-size: 13px; color: #71767B;">
            Se non hai ancora un account, creane uno con questa email per accedere al brand.
        </p>
    '''
    return get_base_template(content, f"Invito a collaborare su {brand_name}")


# ─── PED EMAIL TEMPLATES ───

def get_ped_notification_email(brand_name: str, ped_url: str) -> str:
    button = get_button_html("Visualizza Piano Editoriale", ped_url)
    
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Piano Editoriale Pronto! 🎉
        </h2>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Il Piano Editoriale per <strong style="color: #1D9BF0;">{brand_name}</strong> è pronto per la revisione!
        </p>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Puoi visionarlo e lasciare le tue note cliccando il pulsante qui sotto.
        </p>
        {button}
        <p style="margin: 24px 0 0; font-size: 13px; color: #71767B;">
            Se non riesci ad accedere, contatta chi gestisce il brand.
        </p>
    '''
    return get_base_template(content, f"Piano Editoriale di {brand_name} pronto!")


# ─── AFFILIATE EMAIL TEMPLATES ───

def get_affiliate_payout_requested_email(amount: float, paypal_email: str) -> str:
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Richiesta Pagamento Ricevuta 💰
        </h2>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Abbiamo ricevuto la tua richiesta di pagamento per le commissioni affiliate.
        </p>
        <div style="margin: 16px 0; padding: 16px; background-color: #202327; border-radius: 8px;">
            <p style="margin: 0 0 8px; font-size: 14px; color: #71767B;">Importo richiesto:</p>
            <p style="margin: 0; font-size: 24px; font-weight: 700; color: #1D9BF0;">€{amount:.2f}</p>
            <p style="margin: 12px 0 0; font-size: 13px; color: #71767B;">
                PayPal: <strong style="color: #E7E9EA;">{paypal_email}</strong>
            </p>
        </div>
        <p style="margin: 16px 0 0; font-size: 14px; color: #71767B;">
            Il pagamento verrà elaborato entro 5-7 giorni lavorativi. Ti invieremo una conferma quando sarà completato.
        </p>
    '''
    return get_base_template(content, "Richiesta pagamento affiliato")


def get_affiliate_payout_paid_email(amount: float) -> str:
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Pagamento Completato! 🎉
        </h2>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Ottime notizie! Il tuo pagamento affiliato è stato completato con successo.
        </p>
        <div style="margin: 16px 0; padding: 16px; background-color: #202327; border-radius: 8px; text-align: center;">
            <p style="margin: 0 0 8px; font-size: 14px; color: #71767B;">Importo pagato:</p>
            <p style="margin: 0; font-size: 28px; font-weight: 700; color: #00BA7C;">€{amount:.2f}</p>
        </div>
        <p style="margin: 16px 0 0; font-size: 14px; color: #E7E9EA;">
            Grazie per far parte del programma affiliazione {SITE_NAME}! Continua a condividere il tuo link per guadagnare ancora di più.
        </p>
    '''
    return get_base_template(content, "Pagamento affiliato completato!")


def get_affiliate_new_referral_email(referred_email: str, status: str) -> str:
    if status == "converted":
        title = "Nuovo Referral Convertito! 💰"
        status_text = "si è abbonato"
        status_color = "#00BA7C"
        extra_text = "Hai guadagnato una nuova commissione! Controlla il tuo saldo nel pannello affiliazione."
    else:
        title = "Nuovo Referral Registrato! 🎉"
        status_text = "si è registrato"
        status_color = "#1D9BF0"
        extra_text = "Quando si abbona, guadagnerai il 30% del primo mese e il 20% di ogni rinnovo successivo."
    
    button = get_button_html("Vedi i tuoi Referral", f"{SITE_URL}/affiliates")
    
    content = f'''
        <h2 style="margin: 0 0 16px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            {title}
        </h2>
        <p style="margin: 0 0 16px; font-size: 15px; color: #E7E9EA; line-height: 1.6;">
            Un nuovo utente {status_text} tramite il tuo link affiliato!
        </p>
        <div style="margin: 16px 0; padding: 16px; background-color: #202327; border-radius: 8px;">
            <p style="margin: 0 0 8px; font-size: 13px; color: #71767B;">Email utente:</p>
            <p style="margin: 0; font-size: 15px; color: #E7E9EA; font-weight: 500;">{referred_email}</p>
            <p style="margin: 12px 0 0;">
                <span style="display: inline-block; padding: 4px 12px; background-color: {status_color}20; color: {status_color}; border-radius: 20px; font-size: 12px; font-weight: 600;">
                    {status.upper()}
                </span>
            </p>
        </div>
        <p style="margin: 0 0 16px; font-size: 14px; color: #71767B;">
            {extra_text}
        </p>
        {button}
    '''
    return get_base_template(content, title)


# Send email function (async, non-blocking)
async def send_email(to: str, subject: str, html: str) -> dict:
    """Send email using Resend API"""
    if not resend.api_key:
        logger.error("RESEND_API_KEY not configured")
        return {"success": False, "error": "Email service not configured"}
    
    params = {
        "from": SENDER_EMAIL,
        "to": [to],
        "subject": subject,
        "html": html
    }
    
    try:
        # Run sync SDK in thread to keep FastAPI non-blocking
        email_response = await asyncio.to_thread(resend.Emails.send, params)
        logger.info(f"Email sent to {to}: {subject}")
        return {"success": True, "email_id": email_response.get("id")}
    except Exception as e:
        logger.error(f"Failed to send email to {to}: {str(e)}")
        return {"success": False, "error": str(e)}


# Convenience functions for specific email types
async def send_welcome_email(to: str, full_name: str, confirmation_url: Optional[str] = None) -> dict:
    html = get_welcome_email(full_name, confirmation_url)
    subject = f"Benvenuto su {SITE_NAME}! 🎉"
    return await send_email(to, subject, html)

async def send_confirmation_email(to: str, confirmation_url: str) -> dict:
    html = get_email_confirmation(confirmation_url)
    subject = "Conferma il tuo indirizzo email"
    return await send_email(to, subject, html)

async def send_password_reset_email(to: str, reset_url: str) -> dict:
    html = get_password_reset_email(reset_url)
    subject = "Reimposta la tua password"
    return await send_email(to, subject, html)

async def send_email_change_email(to: str, new_email: str, confirmation_url: str) -> dict:
    html = get_email_change_email(new_email, confirmation_url)
    subject = "Conferma il cambio email"
    return await send_email(to, subject, html)

async def send_account_deleted_email(to: str, full_name: str) -> dict:
    html = get_account_deleted_email(full_name)
    subject = "Il tuo account è stato eliminato"
    return await send_email(to, subject, html)

async def send_notification_email(to: str, subject: str, title: str, message: str, action_url: Optional[str] = None, action_text: Optional[str] = None) -> dict:
    html = get_notification_email(title, message, action_url, action_text)
    return await send_email(to, subject, html)


# ─── COLLABORATOR EMAIL FUNCTIONS ───

async def send_collaborator_invite_email(to: str, brand_name: str, role: str, inviter_name: Optional[str] = None, app_url: Optional[str] = None) -> dict:
    url = app_url or SITE_URL
    html = get_collaborator_invite_email(brand_name, role, inviter_name, url)
    subject = f"Sei stato invitato a collaborare su {brand_name}"
    return await send_email(to, subject, html)


# ─── PED EMAIL FUNCTIONS ───

async def send_ped_notification_emails(emails: list[str], brand_name: str, ped_url: str) -> dict:
    """Send PED notification to multiple emails"""
    html = get_ped_notification_email(brand_name, ped_url)
    subject = f"Il Piano Editoriale di {brand_name} è pronto!"
    
    results = []
    for email in emails:
        result = await send_email(email, subject, html)
        results.append({"email": email, **result})
    
    return {"success": True, "results": results}


# ─── AFFILIATE EMAIL FUNCTIONS ───

async def send_affiliate_payout_requested_email(to: str, amount: float, paypal_email: str) -> dict:
    html = get_affiliate_payout_requested_email(amount, paypal_email)
    subject = "Richiesta pagamento affiliato ricevuta"
    return await send_email(to, subject, html)

async def send_affiliate_payout_paid_email(to: str, amount: float) -> dict:
    html = get_affiliate_payout_paid_email(amount)
    subject = "Pagamento affiliato completato!"
    return await send_email(to, subject, html)

async def send_affiliate_new_referral_email(to: str, referred_email: str, status: str) -> dict:
    html = get_affiliate_new_referral_email(referred_email, status)
    subject = "Nuovo referral convertito!" if status == "converted" else "Nuovo referral registrato!"
    return await send_email(to, subject, html)


# ─── COMPETITOR DIGEST EMAIL ───

def get_competitor_digest_email(top_items: list, total_analyzed: int, app_url: str = "") -> str:
    """Beautiful competitor digest email with top 3 content"""
    rows = ""
    for i, item in enumerate(top_items[:3]):
        platform = item.get("platform", "tiktok")
        platform_color = "#00f2ea" if platform == "tiktok" else "#E1306C"
        platform_label = "TikTok" if platform == "tiktok" else "Instagram"
        desc = (item.get("description", "") or "")[:100]
        engagement = item.get("engagement", 0)
        eng_str = f"{engagement / 1_000_000:.1f}M" if engagement >= 1_000_000 else f"{engagement / 1_000:.1f}K" if engagement >= 1_000 else str(engagement)

        rows += f'''
        <tr>
            <td style="padding: 12px 0; border-bottom: 1px solid #2F3336;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                    <tr>
                        <td width="36" valign="top">
                            <div style="width: 32px; height: 32px; border-radius: 8px; background-color: {platform_color}20; text-align: center; line-height: 32px; font-size: 16px; font-weight: 700; color: {platform_color};">
                                {i + 1}
                            </div>
                        </td>
                        <td style="padding-left: 12px;">
                            <p style="margin: 0; font-size: 14px; font-weight: 600; color: #F7F9F9;">
                                @{item.get("username", "?")}
                                <span style="display: inline-block; padding: 2px 6px; margin-left: 6px; font-size: 10px; font-weight: 700; color: {platform_color}; background-color: {platform_color}15; border-radius: 4px;">{platform_label}</span>
                            </p>
                            <p style="margin: 4px 0 0; font-size: 12px; color: #71767B; line-height: 1.4;">
                                {desc}{"..." if len(desc) == 100 else ""}
                            </p>
                            <p style="margin: 4px 0 0; font-size: 12px; color: #FFDA33; font-weight: 600;">
                                {eng_str} engagement
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
        '''

    url = app_url.rstrip("/") if app_url else SITE_URL
    button = get_button_html("Vedi tutti i competitor", f"{url}/competitors")

    content = f'''
        <h2 style="margin: 0 0 8px; font-size: 20px; font-weight: 600; color: #F7F9F9;">
            Report Competitors
        </h2>
        <p style="margin: 0 0 16px; font-size: 14px; color: #71767B;">
            {total_analyzed} contenuti analizzati dai tuoi competitor.
        </p>
        <div style="margin: 16px 0; padding: 16px; background-color: #202327; border-radius: 12px;">
            <p style="margin: 0 0 12px; font-size: 11px; font-weight: 700; color: #71767B; text-transform: uppercase; letter-spacing: 1px;">
                Top 3 della settimana
            </p>
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                {rows}
            </table>
        </div>
        {button}
    '''
    return get_base_template(content, f"Report Competitors - {total_analyzed} contenuti analizzati")


async def send_competitor_digest_email(to: str, top_items: list, total_analyzed: int, app_url: str = "") -> dict:
    html = get_competitor_digest_email(top_items, total_analyzed, app_url)
    subject = f"Report Competitors - Top {len(top_items[:3])} della settimana"
    return await send_email(to, subject, html)
