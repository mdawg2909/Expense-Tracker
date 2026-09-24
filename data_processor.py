import pandas as pd
import numpy as np
from pathlib import Path
import json, re

CATEGORY_GROUPS = {
    "Food": ["Breakfast", "Lunch", "Dinner", "Dinnner", "Snacks"],
    "Drinks": ["Drinks"],
    "Transport": ["Train", "Tram", "Bus", "Bike", "Uber", "Travel", "Flight"],
    "Social": ["Outing", "Vacation"],
    "Essentials": ["Groceries", "Bills", "Rent"],
    "Misc": ["Misc"],
}

CATEGORY_NORMALISE = {"Dinnner": "Dinner"}

MONTH_ORDER = [
    "Feb 2025","Mar 2025","Apr 2025","May 2025","Jun 2025","Jul 2025",
    "Aug 2025","Sep 2025","Oct 2025","Nov 2025","Dec 2025","Jan 2026",
    "Feb 2026","Mar 2026","Apr 2026","May 2026","Jun 2026","Jul 2026",
    "Aug 2026","Sep 2026",
]


def load_from_csv(path="data_cache.csv") -> pd.DataFrame:
    df = pd.read_csv(path)
    return _clean(df)


def load_from_sheets_content(content: str) -> pd.DataFrame:
    """Parse the markdown table content returned by Google Drive MCP."""
    rows = []
    for line in content.split("\n"):
        if re.match(r'\|\s*(Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|Jan)\s+20\d\d', line):
            cols = [c.strip() for c in line.split("|")]
            cols = [c for c in cols if c != ""]
            if len(cols) >= 6:
                date = cols[3] if len(cols) > 3 else ""
                if re.match(r'\d{1,2}/\d{1,2}/\d{4}', date):
                    rows.append({
                        "Month": cols[0].strip(),
                        "Week": cols[1].strip() if len(cols) > 1 else "",
                        "DayOfWeek": cols[2].strip() if len(cols) > 2 else "",
                        "Date": date.strip(),
                        "Category": cols[4].strip() if len(cols) > 4 else "",
                        "Cost": cols[5].strip() if len(cols) > 5 else "0",
                        "Comments": cols[6].strip() if len(cols) > 6 else "",
                    })
    df = pd.DataFrame(rows)
    return _clean(df)


def _clean(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    df["Category"] = df["Category"].replace(CATEGORY_NORMALISE)
    df["Cost"] = pd.to_numeric(df["Cost"].astype(str).str.replace(",", ""), errors="coerce").fillna(0)
    df = df[df["Cost"] > 0].copy()
    df = df[~df["Category"].isin(["0", "0.00", ""])].copy()

    df["Date"] = pd.to_datetime(df["Date"], format="%m/%d/%Y", errors="coerce")
    df = df.dropna(subset=["Date"]).copy()

    df["Month"] = df["Date"].dt.to_period("M").dt.strftime("%b %Y")
    df["Year"] = df["Date"].dt.year
    df["MonthNum"] = df["Date"].dt.month
    df["DayOfWeek"] = df["Date"].dt.day_name()

    df["Group"] = df["Category"].apply(_get_group)

    # Ordered month categorical
    all_months = sorted(df["Month"].unique(), key=lambda m: pd.to_datetime(m, format="%b %Y"))
    df["Month"] = pd.Categorical(df["Month"], categories=all_months, ordered=True)

    return df.reset_index(drop=True)


def _get_group(cat: str) -> str:
    for group, cats in CATEGORY_GROUPS.items():
        if cat in cats:
            return group
    return "Misc"


def monthly_summary(df: pd.DataFrame) -> pd.DataFrame:
    return (
        df.groupby("Month", observed=True)["Cost"]
        .agg(["sum", "mean", "count"])
        .rename(columns={"sum": "Total", "mean": "AvgPerTx", "count": "Transactions"})
        .reset_index()
    )


def category_monthly(df: pd.DataFrame) -> pd.DataFrame:
    return (
        df.groupby(["Month", "Category"], observed=True)["Cost"]
        .sum()
        .reset_index()
        .rename(columns={"Cost": "Total"})
    )


def group_monthly(df: pd.DataFrame) -> pd.DataFrame:
    return (
        df.groupby(["Month", "Group"], observed=True)["Cost"]
        .sum()
        .reset_index()
        .rename(columns={"Cost": "Total"})
    )


def daily_summary(df: pd.DataFrame) -> pd.DataFrame:
    return (
        df.groupby("Date")["Cost"]
        .sum()
        .reset_index()
        .rename(columns={"Cost": "Total"})
    )


def dow_summary(df: pd.DataFrame) -> pd.DataFrame:
    order = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"]
    out = df.groupby("DayOfWeek")["Cost"].agg(["sum","mean"]).reset_index()
    out["DayOfWeek"] = pd.Categorical(out["DayOfWeek"], categories=order, ordered=True)
    return out.sort_values("DayOfWeek")
