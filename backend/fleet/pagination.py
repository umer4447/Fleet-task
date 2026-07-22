from rest_framework.pagination import PageNumberPagination


class StandardResultsSetPagination(PageNumberPagination):
    """Default pagination that lets clients opt into a larger page.

    ``?page_size=`` is handy for the frontend's select dropdowns, which need the
    full list of offices/mechanics rather than only the first page.
    """

    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 200
