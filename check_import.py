try:
    from binance.um_futures import UMFutures
    print("Import successful")
except ImportError as e:
    print(f"Import failed: {e}")
    try:
        import binance
        print(f"binance package path: {binance.__path__}")
        print(f"binance dir: {dir(binance)}")
    except Exception as ex:
        print(f"Could not import binance: {ex}")