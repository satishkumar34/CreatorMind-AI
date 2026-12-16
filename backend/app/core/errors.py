class AppError(Exception):
    """An error whose message is safe to show to the user."""

    def __init__(self, message: str, status_code: int = 400, code: str = "bad_request"):
        super().__init__(message)
        self.message, self.status_code, self.code = message, status_code, code


def not_found(what: str = "Item") -> AppError:
    return AppError(f"{what} not found.", 404, "not_found")
