package com.nammathottam.entity;

/** Selling unit of a product. The short label is shown next to the quantity, e.g. "500 g". */
public enum Unit {
    KG("kg"),
    GRAM("g"),
    LITRE("L"),
    ML("ml"),
    PIECE("pcs"),
    PACKET("pkt"),
    BUNCH("bunch"),
    DOZEN("dozen");

    private final String shortLabel;

    Unit(String shortLabel) {
        this.shortLabel = shortLabel;
    }

    public String getShortLabel() {
        return shortLabel;
    }
}
