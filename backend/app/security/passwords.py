from pwdlib import PasswordHash

# Uses Argon2 with safe default settings
_password_hash = PasswordHash.recommended()


def hash_password(plain_password: str) -> str:
    # Turn a real password into a hash we can safely store
    return _password_hash.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    # Check whether a typed password matches a stored hash
    return _password_hash.verify(plain_password, hashed_password)