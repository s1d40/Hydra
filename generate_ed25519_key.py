from cryptography.hazmat.primitives.asymmetric import ed25519
from cryptography.hazmat.primitives import serialization

# Generate a new Ed25519 private key
private_key = ed25519.Ed25519PrivateKey.generate()

# Serialize the private key to PEM format
private_pem = private_key.private_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PrivateFormat.PKCS8,
    encryption_algorithm=serialization.NoEncryption()
)

# Serialize the public key to PEM format
public_key = private_key.public_key()
public_pem = public_key.public_bytes(
    encoding=serialization.Encoding.PEM,
    format=serialization.PublicFormat.SubjectPublicKeyInfo
)

# Save the private key to a file
with open("test-prv-key.pem", "wb") as f:
    f.write(private_pem)

# Save the public key to a file
with open("test-pub-key.pem", "wb") as f:
    f.write(public_pem)

print("New Ed25519 private key saved to test-prv-key.pem")
print("New Ed25519 public key saved to test-pub-key.pem")