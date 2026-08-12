"""登录认证：密码哈希（PBKDF2，标准库零依赖）+ token 工具。"""
import hashlib
import hmac
import secrets

_ITERATIONS = 100_000


def hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    """返回 (哈希十六进制, 盐)。salt 为空时自动生成。"""
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), _ITERATIONS)
    return digest.hex(), salt


def verify_password(password: str, salt: str, expected_hash: str) -> bool:
    """恒定时间比对，防时序侧信道。"""
    actual, _ = hash_password(password, salt)
    return hmac.compare_digest(actual, expected_hash)
