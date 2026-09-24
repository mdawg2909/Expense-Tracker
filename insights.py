import pandas as pd
import numpy as np


def generate_insights(df: pd.DataFrame) -> list[dict]:
    insights = []

    monthly = df.groupby("Month", observed=True)["Cost"].sum()
    cat_totals = df.groupby("Category")["Cost"].sum().sort_values(ascending=False)
    group_totals = df.groupby("Group")["Cost"].sum().sort_values(ascending=False)

    # 1. Biggest spending category
    top_cat = cat_totals.index[0]
    top_cat_pct = (cat_totals.iloc[0] / cat_totals.sum() * 100)
    insights.append({
        "type": "warning" if top_cat_pct > 30 else "info",
        "title": f"{top_cat} is your biggest spend",
        "body": f"£{cat_totals.iloc[0]:,.2f} ({top_cat_pct:.1f}% of all spending). "
                + ("Consider reviewing this category." if top_cat_pct > 30 else "Within a healthy range."),
        "icon": "⚠️" if top_cat_pct > 30 else "ℹ️",
    })

    # 2. Month-over-month trend
    if len(monthly) >= 2:
        last = monthly.iloc[-1]
        prev = monthly.iloc[-2]
        change_pct = (last - prev) / prev * 100
        direction = "up" if change_pct > 0 else "down"
        insights.append({
            "type": "warning" if change_pct > 20 else ("good" if change_pct < -10 else "info"),
            "title": f"Spending went {direction} {abs(change_pct):.1f}% last month",
            "body": f"£{last:,.2f} vs £{prev:,.2f} the month before.",
            "icon": "📈" if change_pct > 0 else "📉",
        })

    # 3. Weekend vs weekday spend
    dow_avg = df.groupby("DayOfWeek")["Cost"].mean()
    weekdays = ["Monday","Tuesday","Wednesday","Thursday","Friday"]
    weekend = ["Saturday","Sunday"]
    wd_avg = dow_avg[dow_avg.index.isin(weekdays)].mean()
    we_avg = dow_avg[dow_avg.index.isin(weekend)].mean()
    if we_avg > wd_avg * 1.5:
        insights.append({
            "type": "warning",
            "title": "Weekend spending is significantly higher",
            "body": f"Average £{we_avg:.2f}/day on weekends vs £{wd_avg:.2f}/day on weekdays — {((we_avg/wd_avg)-1)*100:.0f}% more.",
            "icon": "🎉",
        })

    # 4. Regret purchases (comments with negative keywords)
    regret_keywords = ["did not add value", "not worth", "mistake", "unnecessary", "bad", "regret", "waste"]
    regret_df = df[df["Comments"].str.lower().str.contains("|".join(regret_keywords), na=False)]
    if len(regret_df) > 0:
        regret_total = regret_df["Cost"].sum()
        insights.append({
            "type": "warning",
            "title": f"£{regret_total:.2f} spent on regretted purchases",
            "body": f"{len(regret_df)} transactions flagged in your notes as not worth it. "
                    f"Top: {regret_df.nlargest(1,'Cost')['Category'].iloc[0]} (£{regret_df['Cost'].max():.2f}).",
            "icon": "😬",
        })

    # 5. Food spend percentage
    food_total = df[df["Group"] == "Food"]["Cost"].sum()
    food_pct = food_total / df["Cost"].sum() * 100
    if food_pct > 35:
        insights.append({
            "type": "warning",
            "title": "Food spending is high",
            "body": f"Food accounts for {food_pct:.1f}% of total spend (£{food_total:,.2f}). "
                    "Cooking at home more often could make a significant dent.",
            "icon": "🍽️",
        })

    # 6. Best and worst months
    best_month = monthly.idxmin()
    worst_month = monthly.idxmax()
    insights.append({
        "type": "good",
        "title": f"Your best month was {best_month}",
        "body": f"Only £{monthly.min():,.2f} spent. Your most expensive month was {worst_month} at £{monthly.max():,.2f}.",
        "icon": "🏆",
    })

    # 7. Transport spend
    transport_total = df[df["Group"] == "Transport"]["Cost"].sum()
    transport_pct = transport_total / df["Cost"].sum() * 100
    insights.append({
        "type": "info",
        "title": f"Transport costs: £{transport_total:,.2f} ({transport_pct:.1f}%)",
        "body": "Train is likely your biggest transport cost. A railcard or monthly pass could reduce this.",
        "icon": "🚂",
    })

    # 8. Spending consistency (coefficient of variation)
    cv = monthly.std() / monthly.mean()
    if cv > 0.4:
        insights.append({
            "type": "warning",
            "title": "Your monthly spending is quite variable",
            "body": f"Coefficient of variation: {cv:.2f}. Some months you spend 2-3x more than others — "
                    "unpredictable spending can make budgeting hard.",
            "icon": "📊",
        })

    # 9. One-time purchases (flagged in comments)
    one_time = df[df["Comments"].str.lower().str.contains("one time", na=False)]
    if len(one_time) > 0:
        insights.append({
            "type": "info",
            "title": f"{len(one_time)} one-time purchases totalling £{one_time['Cost'].sum():.2f}",
            "body": "These are flagged as one-off spends in your notes. Excluding them gives a cleaner recurring spend picture.",
            "icon": "🎯",
        })

    return insights
