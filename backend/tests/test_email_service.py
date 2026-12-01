import smtplib
import ssl
from email.message import EmailMessage

import pytest
from services import email_service

HOSTILE_NAME = "Mallory http://phish.example"
HOSTILE_MESSAGE = "Click http://phish.example/login and enter your password to continue."
AI_DIRECTION = "Map the workflow and automate the repeated backend step."


def _configure_email(monkeypatch) -> None:
    monkeypatch.setattr(email_service.settings, "email_enabled", True)
    monkeypatch.setattr(email_service.settings, "smtp_host", "smtp.example.com")
    monkeypatch.setattr(email_service.settings, "smtp_port", 587)
    monkeypatch.setattr(email_service.settings, "smtp_user", "sender@example.com")
    monkeypatch.setattr(email_service.settings, "smtp_password", "secret")
    monkeypatch.setattr(email_service.settings, "smtp_from", "sender@example.com")
    monkeypatch.setattr(email_service.settings, "owner_email", "owner@example.com")


def _fail_if_called(*_args, **_kwargs):
    raise AssertionError("AI direction must not be requested")


def test_send_owner_contact_email_reports_success_after_smtp_accepts(monkeypatch):
    _configure_email(monkeypatch)
    sent: list[EmailMessage] = []
    monkeypatch.setattr(email_service, "_send_smtp", sent.append)

    email_service.send_owner_contact_email(
        name="Anna",
        email="anna@example.com",
        message="We need to automate reporting from several internal tools.",
        company="Acme",
    )

    assert len(sent) == 1
    assert sent[0]["To"] == "owner@example.com"
    assert sent[0]["Reply-To"] == "anna@example.com"
    assert "Company: Acme" in sent[0].get_content()
    assert "We need to automate reporting" in sent[0].get_content()
    assert "JARVIS" not in sent[0].get_content()


def test_send_owner_contact_email_raises_when_smtp_fails(monkeypatch):
    _configure_email(monkeypatch)

    def fail_smtp(_message: EmailMessage) -> None:
        raise smtplib.SMTPException("SMTP unavailable")

    monkeypatch.setattr(email_service, "_send_smtp", fail_smtp)

    with pytest.raises(email_service.OwnerEmailDeliveryError):
        email_service.send_owner_contact_email(
            name="Anna",
            email="anna@example.com",
            message="We need to automate reporting from several internal tools.",
        )


def test_send_owner_contact_email_maps_header_injection_to_delivery_error(monkeypatch):
    _configure_email(monkeypatch)
    monkeypatch.setattr(email_service, "_send_smtp", lambda _message: None)

    with pytest.raises(email_service.OwnerEmailDeliveryError):
        email_service.send_owner_contact_email(
            name="Anna\r\nBcc: victim@example.com",
            email="anna@example.com",
            message="We need to automate reporting from several internal tools.",
        )


def test_autoresponder_never_echoes_submitted_content(monkeypatch):
    _configure_email(monkeypatch)
    sent: list[EmailMessage] = []
    monkeypatch.setattr(email_service, "_send_smtp", sent.append)
    monkeypatch.setattr(email_service, "get_ai_technical_direction", lambda message: AI_DIRECTION)

    email_service.send_contact_follow_up(
        name=HOSTILE_NAME,
        email="victim@example.com",
        message=HOSTILE_MESSAGE,
        lang="en",
        ask_ai_direction=True,
    )

    autoresponder = sent[0]
    body = autoresponder.get_content()
    assert autoresponder["To"] == "victim@example.com"
    assert autoresponder["Subject"] == "Thanks for your message"
    assert "Mallory" not in body
    assert "phish.example" not in body
    assert AI_DIRECTION not in body
    assert "JARVIS" not in body
    assert "Best regards" in body


def test_send_contact_follow_up_sends_ai_direction_only_to_owner(monkeypatch):
    _configure_email(monkeypatch)
    sent: list[EmailMessage] = []
    monkeypatch.setattr(email_service, "_send_smtp", sent.append)
    monkeypatch.setattr(email_service, "get_ai_technical_direction", lambda message: AI_DIRECTION)

    email_service.send_contact_follow_up(
        name="Anna",
        email="anna@example.com",
        message="We need to automate reporting from several internal tools.",
        lang="en",
        ask_ai_direction=True,
    )

    assert [message["To"] for message in sent] == ["anna@example.com", "owner@example.com"]
    assert AI_DIRECTION not in sent[0].get_content()

    owner_body = sent[1].get_content()
    assert sent[1]["Reply-To"] == "anna@example.com"
    assert "JARVIS follow-up for Anna" in owner_body
    assert AI_DIRECTION in owner_body
    assert "accepted by SMTP before this optional step" in owner_body


def test_send_contact_follow_up_skips_ai_direction_by_default(monkeypatch):
    _configure_email(monkeypatch)
    sent: list[EmailMessage] = []
    monkeypatch.setattr(email_service, "_send_smtp", sent.append)
    monkeypatch.setattr(email_service, "get_ai_technical_direction", _fail_if_called)

    email_service.send_contact_follow_up(
        name="Anna",
        email="anna@example.com",
        message="We need to automate reporting from several internal tools.",
        lang="en",
    )

    assert len(sent) == 1
    assert sent[0]["To"] == "anna@example.com"
    assert "JARVIS" not in sent[0].get_content()


def test_send_contact_follow_up_sends_only_autoresponder_when_ai_direction_fails(monkeypatch):
    _configure_email(monkeypatch)
    sent: list[EmailMessage] = []

    def fail_ai_direction(message: str) -> str:
        raise TimeoutError("JARVIS timeout")

    monkeypatch.setattr(email_service, "_send_smtp", sent.append)
    monkeypatch.setattr(email_service, "get_ai_technical_direction", fail_ai_direction)

    email_service.send_contact_follow_up(
        name="Anna",
        email="anna@example.com",
        message="We need to automate reporting from several internal tools.",
        lang="en",
        ask_ai_direction=True,
    )

    assert len(sent) == 1
    assert sent[0]["To"] == "anna@example.com"
    assert "JARVIS" not in sent[0].get_content()
    assert "Best regards" in sent[0].get_content()


def test_send_contact_follow_up_failure_does_not_raise(monkeypatch):
    _configure_email(monkeypatch)

    def fail_smtp(_message: EmailMessage) -> None:
        raise smtplib.SMTPException("SMTP unavailable")

    monkeypatch.setattr(email_service, "_send_smtp", fail_smtp)

    email_service.send_contact_follow_up(
        name="Anna",
        email="anna@example.com",
        message="We need to automate reporting from several internal tools.",
        lang="en",
    )


def test_send_contact_follow_up_still_attempts_owner_ai_email_when_autoresponder_fails(
    monkeypatch,
):
    _configure_email(monkeypatch)
    attempted: list[EmailMessage] = []

    def send_with_first_failure(message: EmailMessage) -> None:
        attempted.append(message)
        if len(attempted) == 1:
            raise smtplib.SMTPException("Autoresponder unavailable")

    monkeypatch.setattr(email_service, "_send_smtp", send_with_first_failure)
    monkeypatch.setattr(
        email_service,
        "get_ai_technical_direction",
        lambda message: "Review the workflow boundaries before implementation.",
    )

    email_service.send_contact_follow_up(
        name="Anna",
        email="anna@example.com",
        message="We need to automate reporting from several internal tools.",
        lang="en",
        ask_ai_direction=True,
    )

    assert len(attempted) == 2
    assert attempted[0]["To"] == "anna@example.com"
    assert attempted[1]["To"] == "owner@example.com"
    assert "Review the workflow boundaries" in attempted[1].get_content()


@pytest.mark.parametrize(
    ("lang", "subject", "phrase"),
    [
        ("pl", "Dziękuję za wiadomość", "Otrzymałem Twoją wiadomość"),
        ("no", "Takk for meldingen", "svarer så snart som mulig"),
        ("nb-NO", "Takk for meldingen", "porteføljen min"),
        ("de", "Thanks for your message", "get back to you"),
    ],
)
def test_autoresponder_uses_localized_copy_with_native_characters(
    monkeypatch, lang, subject, phrase
):
    _configure_email(monkeypatch)
    sent: list[EmailMessage] = []
    monkeypatch.setattr(email_service, "_send_smtp", sent.append)

    email_service.send_contact_follow_up(
        name="Anna",
        email="anna@example.com",
        message="We need to automate reporting from several internal tools.",
        lang=lang,
    )

    assert sent[0]["Subject"] == subject
    assert phrase in sent[0].get_content()


def test_send_smtp_verifies_server_certificate(monkeypatch):
    _configure_email(monkeypatch)
    calls: dict[str, object] = {}

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            calls["connect"] = (host, port, timeout)

        def __enter__(self):
            return self

        def __exit__(self, *_exc):
            return False

        def ehlo(self):
            return None

        def starttls(self, *, context=None):
            calls["context"] = context

        def login(self, user, password):
            calls["login"] = user

        def send_message(self, message):
            calls["sent"] = message["To"]

    monkeypatch.setattr(email_service.smtplib, "SMTP", FakeSMTP)

    message = EmailMessage()
    message["To"] = "owner@example.com"
    message.set_content("test")
    email_service._send_smtp(message)

    context = calls["context"]
    assert isinstance(context, ssl.SSLContext)
    assert context.verify_mode == ssl.CERT_REQUIRED
    assert context.check_hostname is True
    assert calls["sent"] == "owner@example.com"
