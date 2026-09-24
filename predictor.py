import pandas as pd
import numpy as np
from data_processor import monthly_summary, group_monthly


def predict_next_months(df: pd.DataFrame, n_months: int = 3) -> pd.DataFrame:
    """Predict total spend for the next n months using weighted moving average + trend."""
    monthly = monthly_summary(df).copy()
    monthly["MonthIdx"] = range(len(monthly))
    totals = monthly["Total"].values

    if len(totals) < 3:
        avg = totals.mean()
        predictions = []
        last_month = pd.to_datetime(str(monthly["Month"].iloc[-1]), format="%b %Y")
        for i in range(1, n_months + 1):
            future = last_month + pd.DateOffset(months=i)
            predictions.append({"Month": future.strftime("%b %Y"), "Predicted": avg, "Lower": avg * 0.85, "Upper": avg * 1.15})
        return pd.DataFrame(predictions)

    # Weighted moving average (recent months weighted more)
    weights = np.array([0.5, 0.3, 0.2]) if len(totals) >= 3 else np.ones(len(totals)) / len(totals)
    recent = totals[-len(weights):]
    wma = np.dot(recent, weights[:len(recent)] / weights[:len(recent)].sum())

    # Linear trend on last 6 months
    lookback = min(6, len(totals))
    x = np.arange(lookback)
    y = totals[-lookback:]
    slope, intercept = np.polyfit(x, y, 1)

    # Seasonality: same month last year if available
    last_month_dt = pd.to_datetime(str(monthly["Month"].iloc[-1]), format="%b %Y")

    predictions = []
    for i in range(1, n_months + 1):
        future_dt = last_month_dt + pd.DateOffset(months=i)
        future_str = future_dt.strftime("%b %Y")

        # Check if same month exists in prior year
        prior_year = future_dt - pd.DateOffset(years=1)
        prior_str = prior_year.strftime("%b %Y")
        prior_match = monthly[monthly["Month"].astype(str) == prior_str]

        trend_pred = intercept + slope * (len(totals) - lookback + lookback + i - 1)

        if not prior_match.empty:
            prior_val = prior_match["Total"].iloc[0]
            # Blend: 40% WMA, 30% trend, 30% seasonal
            pred = 0.4 * wma + 0.3 * trend_pred + 0.3 * prior_val
        else:
            # Blend: 60% WMA, 40% trend
            pred = 0.6 * wma + 0.4 * trend_pred

        pred = max(pred, 0)
        std = totals[-min(6, len(totals)):].std()
        predictions.append({
            "Month": future_str,
            "Predicted": round(pred, 2),
            "Lower": round(max(pred - 1.5 * std, 0), 2),
            "Upper": round(pred + 1.5 * std, 2),
        })

    return pd.DataFrame(predictions)


def predict_by_category(df: pd.DataFrame, n_months: int = 3) -> pd.DataFrame:
    """Predict per-category spend for next n months."""
    results = []
    last_month_dt = pd.to_datetime(str(df["Month"].cat.categories[-1]), format="%b %Y")

    for cat in df["Category"].unique():
        cat_df = df[df["Category"] == cat]
        monthly_cat = cat_df.groupby("Month", observed=True)["Cost"].sum().reset_index()
        totals = monthly_cat["Cost"].values

        if len(totals) == 0:
            continue

        avg = totals[-min(3, len(totals)):].mean()

        for i in range(1, n_months + 1):
            future_dt = last_month_dt + pd.DateOffset(months=i)
            results.append({
                "Month": future_dt.strftime("%b %Y"),
                "Category": cat,
                "Predicted": round(avg, 2),
            })

    return pd.DataFrame(results)


def budget_vs_actual(df: pd.DataFrame) -> pd.DataFrame:
    """Generate estimated budget as rolling 3-month average for each month."""
    monthly = monthly_summary(df).copy()
    monthly["Budget"] = monthly["Total"].shift(1).rolling(3, min_periods=1).mean()
    monthly["Variance"] = monthly["Total"] - monthly["Budget"]
    monthly["VariancePct"] = (monthly["Variance"] / monthly["Budget"] * 100).round(1)
    return monthly
