"""Send an operator alert over Telegram when TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are set."""

import os

import httpx


def notify(message: str) -> bool:
    token, chat = os.getenv("TELEGRAM_BOT_TOKEN"), os.getenv("TELEGRAM_CHAT_ID")
    print(f"[notify] {message}", flush=True)
    if not token or not chat:
        return False
    try:
        response = httpx.post(
            f"https://api.telegram.org/bot{token}/sendMessage", json={"chat_id": chat, "text": message}, timeout=15
        )
        response.raise_for_status()
    except Exception as exc:
        # The exception text contains the URL, and the URL contains the token.
        print(f"[notify] could not send: {type(exc).__name__}", flush=True)
        return False
    return True
