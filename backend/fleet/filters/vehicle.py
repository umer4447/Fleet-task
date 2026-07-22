import django_filters

from fleet import models


class VehicleFilterSet(django_filters.FilterSet):
    """Vehicle search filters (spec item #3).

    All filters are optional and combine with AND. The three relational filters
    span the reverse ``maintenance_records`` relation, so they set ``distinct=True``
    to avoid duplicate vehicle rows when a vehicle has several matching records.

    Note: ``maintenance_after`` and ``maintenance_before`` are applied as two
    independent joins, so together they mean "the vehicle has some record on or
    after <after> AND some record on or before <before>" (possibly different
    records) rather than "a single record inside the window". This is the
    intended, documented interpretation for the challenge.
    """

    office = django_filters.ModelChoiceFilter(queryset=models.Office.objects.all())
    active = django_filters.BooleanFilter(field_name="active")
    make = django_filters.CharFilter(field_name="make", lookup_expr="icontains")
    model = django_filters.CharFilter(field_name="model", lookup_expr="icontains")
    maintenance_after = django_filters.DateFilter(
        field_name="maintenance_records__maintenance_date",
        lookup_expr="gte",
        distinct=True,
    )
    maintenance_before = django_filters.DateFilter(
        field_name="maintenance_records__maintenance_date",
        lookup_expr="lte",
        distinct=True,
    )
    mechanic_certification_number = django_filters.CharFilter(
        field_name="maintenance_records__mechanic__certification_number",
        lookup_expr="iexact",
        distinct=True,
    )

    class Meta:
        model = models.Vehicle
        fields = ["office", "active", "make", "model"]
