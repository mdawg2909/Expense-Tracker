import streamlit as st
import pandas as pd
import numpy as np
import plotly.graph_objects as go
import plotly.express as px
from pathlib import Path

from data_processor import (
    load_from_csv, load_from_sheets_content,
    monthly_summary, category_monthly, group_monthly,
    daily_summary, dow_summary, CATEGORY_GROUPS,
)
from predictor import predict_next_months, predict_by_category, budget_vs_actual
from insights import generate_insights

# ── palette (categorical, validated for CVD) ──────────────────────────────────
CAT_PALETTE = [
    "#4C72B0", "#DD8452", "#55A868", "#C44E52",
    "#8172B2", "#937860", "#DA8BC3", "#8C8C8C",
]
GROUP_COLORS = {
    "Food":       "#DD8452",
    "Transport":  "#4C72B0",
    "Essentials": "#55A868",
    "Social":     "#C44E52",
    "Drinks":     "#8172B2",
    "Misc":       "#8C8C8C",
}

st.set_page_config(
    page_title="Manchester Expense Tracker",
    page_icon="💷",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ── custom CSS ────────────────────────────────────────────────────────────────
st.markdown("""
<style>
[data-testid="stMetricValue"] { font-size: 1.8rem; font-weight: 700; }
.insight-card { border-radius: 8px; padding: 12px 16px; margin-bottom: 10px; }
.insight-warning { background: #fff3cd; border-left: 4px solid #f0a500; }
.insight-good    { background: #d4edda; border-left: 4px solid #28a745; }
.insight-info    { background: #d1ecf1; border-left: 4px solid #17a2b8; }
.insight-title   { font-weight: 600; margin-bottom: 4px; }
.insight-body    { font-size: 0.9rem; color: #444; }
</style>
""", unsafe_allow_html=True)


# ── data loading ──────────────────────────────────────────────────────────────
@st.cache_data(ttl=300)
def load_data():
    """Try Google Sheets API first, fall back to CSV cache."""
    try:
        from sheets_connector import get_all_sheets_raw
        raw = get_all_sheets_raw()
        # Use first sheet's content
        first_sheet = list(raw.values())[0]
        content_str = "\n".join(["|".join(row) for row in first_sheet])
        df = load_from_sheets_content(content_str)
        return df, "live"
    except Exception:
        pass
    try:
        from mcp_drive_loader import load_from_drive
        df = load_from_drive()
        return df, "drive"
    except Exception:
        pass
    df = load_from_csv("data_cache.csv")
    return df, "cache"


df_full, data_source = load_data()

# ── sidebar ───────────────────────────────────────────────────────────────────
with st.sidebar:
    st.title("💷 Manchester Tracker")
    st.caption(f"Data: {'🟢 Live Google Sheets' if data_source == 'live' else '🟡 Cached ('+data_source+')'}")
    st.markdown("---")

    all_months = list(df_full["Month"].cat.categories)
    selected_months = st.select_slider(
        "Date range",
        options=all_months,
        value=(all_months[0], all_months[-1]),
    )

    all_groups = sorted(df_full["Group"].unique())
    selected_groups = st.multiselect("Category groups", all_groups, default=all_groups)

    exclude_rent = st.checkbox("Exclude Rent", value=False,
        help="Rent is a fixed cost — exclude to see discretionary spending")

    n_predict = st.slider("Months to predict", 1, 6, 3)

    if st.button("🔄 Refresh data"):
        st.cache_data.clear()
        st.rerun()

# ── filter ────────────────────────────────────────────────────────────────────
month_start, month_end = selected_months
all_months_list = list(df_full["Month"].cat.categories)
idx_start = all_months_list.index(month_start)
idx_end   = all_months_list.index(month_end)
months_in_range = all_months_list[idx_start : idx_end + 1]

df = df_full[
    (df_full["Month"].isin(months_in_range)) &
    (df_full["Group"].isin(selected_groups))
].copy()

if exclude_rent:
    df = df[df["Category"] != "Rent"].copy()

# ── tabs ──────────────────────────────────────────────────────────────────────
tab_overview, tab_categories, tab_predict, tab_insights, tab_raw = st.tabs([
    "📊 Overview", "🗂️ Categories", "🔮 Predictions", "💡 Insights", "📋 Raw Data"
])


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 1 — OVERVIEW
# ═══════════════════════════════════════════════════════════════════════════════
with tab_overview:
    st.header("Spending Overview")

    total = df["Cost"].sum()
    avg_monthly = df.groupby("Month", observed=True)["Cost"].sum().mean()
    avg_daily = df.groupby("Date")["Cost"].sum().mean()
    n_tx = len(df)

    c1, c2, c3, c4 = st.columns(4)
    c1.metric("Total Spend", f"£{total:,.2f}")
    c2.metric("Avg / Month", f"£{avg_monthly:,.2f}")
    c3.metric("Avg / Day", f"£{avg_daily:.2f}")
    c4.metric("Transactions", f"{n_tx:,}")

    st.markdown("---")

    # Monthly spend bar + trend line
    monthly = monthly_summary(df)
    bva = budget_vs_actual(df)

    fig_monthly = go.Figure()
    fig_monthly.add_bar(
        x=monthly["Month"].astype(str),
        y=monthly["Total"],
        name="Actual",
        marker_color=CAT_PALETTE[0],
        marker_line_width=0,
    )
    fig_monthly.add_scatter(
        x=bva["Month"].astype(str),
        y=bva["Budget"],
        name="Rolling Avg (budget proxy)",
        mode="lines+markers",
        line=dict(color=CAT_PALETTE[1], width=2, dash="dash"),
        marker=dict(size=6),
    )
    fig_monthly.update_layout(
        title="Monthly Spend vs Rolling Average",
        xaxis_title=None, yaxis_title="£",
        legend=dict(orientation="h", yanchor="bottom", y=1.02),
        plot_bgcolor="white", paper_bgcolor="white",
        hovermode="x unified",
        margin=dict(t=60, b=40),
    )
    fig_monthly.update_xaxes(showgrid=False)
    fig_monthly.update_yaxes(gridcolor="#f0f0f0")
    st.plotly_chart(fig_monthly, use_container_width=True)

    col_l, col_r = st.columns(2)

    with col_l:
        # Group breakdown donut
        grp = df.groupby("Group")["Cost"].sum().reset_index()
        fig_donut = go.Figure(go.Pie(
            labels=grp["Group"],
            values=grp["Cost"],
            hole=0.55,
            marker_colors=[GROUP_COLORS.get(g, "#ccc") for g in grp["Group"]],
            textinfo="label+percent",
            hovertemplate="<b>%{label}</b><br>£%{value:,.2f}<br>%{percent}<extra></extra>",
        ))
        fig_donut.update_layout(
            title="Spend by Group",
            showlegend=False,
            margin=dict(t=50, b=20),
            paper_bgcolor="white",
        )
        st.plotly_chart(fig_donut, use_container_width=True)

    with col_r:
        # Day of week heatmap
        dow = dow_summary(df)
        fig_dow = go.Figure(go.Bar(
            x=dow["DayOfWeek"],
            y=dow["mean"],
            marker_color=CAT_PALETTE[2],
            marker_line_width=0,
            hovertemplate="<b>%{x}</b><br>Avg £%{y:.2f}<extra></extra>",
        ))
        fig_dow.update_layout(
            title="Average Daily Spend by Day of Week",
            xaxis_title=None, yaxis_title="£",
            plot_bgcolor="white", paper_bgcolor="white",
            margin=dict(t=50, b=40),
        )
        fig_dow.update_xaxes(showgrid=False)
        fig_dow.update_yaxes(gridcolor="#f0f0f0")
        st.plotly_chart(fig_dow, use_container_width=True)

    # Actual vs rolling budget variance
    st.subheader("Actual vs Budget (Rolling 3-month avg)")
    bva["color"] = bva["Variance"].apply(lambda v: CAT_PALETTE[3] if v > 0 else CAT_PALETTE[2])
    fig_var = go.Figure()
    fig_var.add_bar(
        x=bva["Month"].astype(str),
        y=bva["Variance"],
        marker_color=bva["color"],
        marker_line_width=0,
        hovertemplate="<b>%{x}</b><br>Variance: £%{y:,.2f}<extra></extra>",
        name="Variance",
    )
    fig_var.add_hline(y=0, line_color="#666", line_width=1)
    fig_var.update_layout(
        title="Over/Under Budget Each Month (red = over, green = under)",
        xaxis_title=None, yaxis_title="£",
        plot_bgcolor="white", paper_bgcolor="white",
        showlegend=False,
        margin=dict(t=50, b=40),
    )
    fig_var.update_xaxes(showgrid=False)
    fig_var.update_yaxes(gridcolor="#f0f0f0")
    st.plotly_chart(fig_var, use_container_width=True)


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 2 — CATEGORIES
# ═══════════════════════════════════════════════════════════════════════════════
with tab_categories:
    st.header("Category Breakdown")

    cat_month = category_monthly(df)
    all_cats = sorted(df["Category"].unique())

    sel_cats = st.multiselect(
        "Filter categories", all_cats, default=all_cats,
        help="Select specific categories to compare"
    )
    cat_month_f = cat_month[cat_month["Category"].isin(sel_cats)]

    # Stacked area by group over time
    grp_month = group_monthly(df)
    grp_pivot = grp_month.pivot(index="Month", columns="Group", values="Total").fillna(0)
    grp_pivot.index = grp_pivot.index.astype(str)

    fig_area = go.Figure()
    for grp in grp_pivot.columns:
        fig_area.add_scatter(
            x=grp_pivot.index,
            y=grp_pivot[grp],
            name=grp,
            stackgroup="one",
            mode="none",
            fillcolor=GROUP_COLORS.get(grp, "#ccc"),
            hovertemplate=f"<b>{grp}</b><br>£%{{y:,.2f}}<extra></extra>",
        )
    fig_area.update_layout(
        title="Monthly Spend by Group (Stacked)",
        xaxis_title=None, yaxis_title="£",
        hovermode="x unified",
        plot_bgcolor="white", paper_bgcolor="white",
        legend=dict(orientation="h", yanchor="bottom", y=1.02),
        margin=dict(t=60, b=40),
    )
    fig_area.update_xaxes(showgrid=False)
    fig_area.update_yaxes(gridcolor="#f0f0f0")
    st.plotly_chart(fig_area, use_container_width=True)

    col_a, col_b = st.columns(2)

    with col_a:
        # Category total bar (horizontal)
        cat_totals = (
            df[df["Category"].isin(sel_cats)]
            .groupby("Category")["Cost"].sum()
            .sort_values(ascending=True)
            .reset_index()
        )
        fig_hbar = go.Figure(go.Bar(
            x=cat_totals["Cost"],
            y=cat_totals["Category"],
            orientation="h",
            marker_color=CAT_PALETTE[0],
            marker_line_width=0,
            hovertemplate="<b>%{y}</b><br>£%{x:,.2f}<extra></extra>",
        ))
        fig_hbar.update_layout(
            title="Total Spend per Category",
            xaxis_title="£", yaxis_title=None,
            plot_bgcolor="white", paper_bgcolor="white",
            margin=dict(t=50, b=40, l=80),
        )
        fig_hbar.update_xaxes(gridcolor="#f0f0f0")
        fig_hbar.update_yaxes(showgrid=False)
        st.plotly_chart(fig_hbar, use_container_width=True)

    with col_b:
        # Monthly trend for selected categories (line)
        pivot = (
            cat_month_f.pivot(index="Month", columns="Category", values="Total")
            .fillna(0)
        )
        pivot.index = pivot.index.astype(str)
        fig_lines = go.Figure()
        for i, cat in enumerate(pivot.columns):
            fig_lines.add_scatter(
                x=pivot.index,
                y=pivot[cat],
                name=cat,
                mode="lines+markers",
                line=dict(color=CAT_PALETTE[i % len(CAT_PALETTE)], width=2),
                marker=dict(size=5),
                hovertemplate=f"<b>{cat}</b><br>£%{{y:,.2f}}<extra></extra>",
            )
        fig_lines.update_layout(
            title="Category Trends Over Time",
            xaxis_title=None, yaxis_title="£",
            hovermode="x unified",
            plot_bgcolor="white", paper_bgcolor="white",
            legend=dict(orientation="h", yanchor="bottom", y=1.02),
            margin=dict(t=60, b=40),
        )
        fig_lines.update_xaxes(showgrid=False)
        fig_lines.update_yaxes(gridcolor="#f0f0f0")
        st.plotly_chart(fig_lines, use_container_width=True)

    # Monthly heatmap — categories × months
    st.subheader("Spend Heatmap (Category × Month)")
    heat_pivot = (
        cat_month[cat_month["Category"].isin(sel_cats)]
        .pivot(index="Category", columns="Month", values="Total")
        .fillna(0)
    )
    heat_pivot.columns = heat_pivot.columns.astype(str)

    fig_heat = go.Figure(go.Heatmap(
        z=heat_pivot.values,
        x=heat_pivot.columns.tolist(),
        y=heat_pivot.index.tolist(),
        colorscale="Blues",
        hovertemplate="<b>%{y}</b> | %{x}<br>£%{z:,.2f}<extra></extra>",
        showscale=True,
    ))
    fig_heat.update_layout(
        xaxis_title=None, yaxis_title=None,
        margin=dict(t=20, b=60, l=100),
        paper_bgcolor="white",
        height=max(300, len(sel_cats) * 28),
    )
    st.plotly_chart(fig_heat, use_container_width=True)


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 3 — PREDICTIONS
# ═══════════════════════════════════════════════════════════════════════════════
with tab_predict:
    st.header(f"Spend Predictions — Next {n_predict} Months")

    st.info(
        "Predictions use a blend of weighted moving average (60%), linear trend (30%), "
        "and year-on-year seasonal patterns (10% when available). "
        "Confidence bands show ±1.5 standard deviations of recent monthly spend.",
        icon="ℹ️",
    )

    preds = predict_next_months(df_full, n_predict)
    monthly_hist = monthly_summary(df_full)

    fig_pred = go.Figure()

    # Historical
    fig_pred.add_bar(
        x=monthly_hist["Month"].astype(str),
        y=monthly_hist["Total"],
        name="Historical",
        marker_color=CAT_PALETTE[0],
        marker_line_width=0,
        opacity=0.8,
    )

    # Prediction bars
    fig_pred.add_bar(
        x=preds["Month"],
        y=preds["Predicted"],
        name="Predicted",
        marker_color=CAT_PALETTE[1],
        marker_line_width=0,
        opacity=0.9,
    )

    # Confidence band
    fig_pred.add_scatter(
        x=preds["Month"].tolist() + preds["Month"].tolist()[::-1],
        y=preds["Upper"].tolist() + preds["Lower"].tolist()[::-1],
        fill="toself",
        fillcolor="rgba(221,132,82,0.15)",
        line=dict(color="rgba(0,0,0,0)"),
        name="Confidence band",
        showlegend=True,
    )

    fig_pred.update_layout(
        title="Historical + Predicted Monthly Spend",
        xaxis_title=None, yaxis_title="£",
        barmode="overlay",
        hovermode="x unified",
        plot_bgcolor="white", paper_bgcolor="white",
        legend=dict(orientation="h", yanchor="bottom", y=1.02),
        margin=dict(t=60, b=40),
    )
    fig_pred.update_xaxes(showgrid=False)
    fig_pred.update_yaxes(gridcolor="#f0f0f0")
    st.plotly_chart(fig_pred, use_container_width=True)

    # Prediction table
    st.subheader("Predicted Spend Summary")
    pred_display = preds.copy()
    pred_display["Predicted"] = pred_display["Predicted"].apply(lambda x: f"£{x:,.2f}")
    pred_display["Lower"] = pred_display["Lower"].apply(lambda x: f"£{x:,.2f}")
    pred_display["Upper"] = pred_display["Upper"].apply(lambda x: f"£{x:,.2f}")
    pred_display.columns = ["Month", "Predicted", "Low Estimate", "High Estimate"]
    st.dataframe(pred_display, use_container_width=True, hide_index=True)

    # Category-level predictions
    st.subheader("Predicted Spend by Category")
    cat_preds = predict_by_category(df_full, n_predict)
    cat_pred_pivot = cat_preds.pivot(index="Category", columns="Month", values="Predicted").fillna(0)

    fig_cat_pred = go.Figure()
    for i, month in enumerate(cat_pred_pivot.columns):
        fig_cat_pred.add_bar(
            x=cat_pred_pivot.index,
            y=cat_pred_pivot[month],
            name=month,
            marker_color=CAT_PALETTE[i % len(CAT_PALETTE)],
            marker_line_width=0,
        )
    fig_cat_pred.update_layout(
        barmode="group",
        xaxis_title=None, yaxis_title="£",
        plot_bgcolor="white", paper_bgcolor="white",
        legend=dict(orientation="h", yanchor="bottom", y=1.02),
        margin=dict(t=60, b=60),
    )
    fig_cat_pred.update_xaxes(showgrid=False, tickangle=-30)
    fig_cat_pred.update_yaxes(gridcolor="#f0f0f0")
    st.plotly_chart(fig_cat_pred, use_container_width=True)


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 4 — INSIGHTS
# ═══════════════════════════════════════════════════════════════════════════════
with tab_insights:
    st.header("Financial Insights")

    insights = generate_insights(df_full)

    for ins in insights:
        css_cls = f"insight-{ins['type']}"
        st.markdown(
            f"""<div class="insight-card {css_cls}">
                <div class="insight-title">{ins['icon']} {ins['title']}</div>
                <div class="insight-body">{ins['body']}</div>
            </div>""",
            unsafe_allow_html=True,
        )

    st.markdown("---")
    st.subheader("Spending Patterns")

    col1, col2 = st.columns(2)

    with col1:
        # Rolling 4-week average
        daily = daily_summary(df_full)
        daily["Rolling"] = daily["Total"].rolling(7, min_periods=1).mean()
        fig_roll = go.Figure()
        fig_roll.add_scatter(
            x=daily["Date"], y=daily["Total"],
            mode="markers", name="Daily",
            marker=dict(color=CAT_PALETTE[0], size=4, opacity=0.5),
        )
        fig_roll.add_scatter(
            x=daily["Date"], y=daily["Rolling"],
            mode="lines", name="7-day avg",
            line=dict(color=CAT_PALETTE[1], width=2),
        )
        fig_roll.update_layout(
            title="Daily Spend + 7-day Rolling Average",
            xaxis_title=None, yaxis_title="£",
            plot_bgcolor="white", paper_bgcolor="white",
            hovermode="x unified",
            legend=dict(orientation="h", yanchor="bottom", y=1.02),
            margin=dict(t=60, b=40),
        )
        fig_roll.update_xaxes(showgrid=False)
        fig_roll.update_yaxes(gridcolor="#f0f0f0")
        st.plotly_chart(fig_roll, use_container_width=True)

    with col2:
        # Top 10 single transactions
        top_tx = df_full.nlargest(10, "Cost")[["Date","Category","Cost","Comments"]].copy()
        top_tx["Date"] = top_tx["Date"].dt.strftime("%d %b %Y")
        top_tx["Cost"] = top_tx["Cost"].apply(lambda x: f"£{x:.2f}")
        st.subheader("Top 10 Biggest Transactions")
        st.dataframe(top_tx, use_container_width=True, hide_index=True)

    # Regret analysis
    regret_kw = ["did not add value", "not worth", "mistake", "unnecessary", "bad", "waste"]
    regret_df = df_full[df_full["Comments"].str.lower().str.contains("|".join(regret_kw), na=False)]
    if len(regret_df) > 0:
        st.subheader(f"😬 Regretted Purchases ({len(regret_df)} transactions)")
        regret_show = regret_df[["Date","Category","Cost","Comments"]].copy()
        regret_show["Date"] = regret_show["Date"].dt.strftime("%d %b %Y")
        regret_show["Cost"] = regret_show["Cost"].apply(lambda x: f"£{x:.2f}")
        st.dataframe(regret_show.sort_values("Cost", ascending=False), use_container_width=True, hide_index=True)

    # Month-over-month % change
    st.subheader("Month-over-Month Spend Change")
    monthly_full = monthly_summary(df_full)
    monthly_full["Change%"] = monthly_full["Total"].pct_change() * 100
    fig_pct = go.Figure(go.Bar(
        x=monthly_full["Month"].astype(str),
        y=monthly_full["Change%"],
        marker_color=[CAT_PALETTE[3] if v > 0 else CAT_PALETTE[2]
                      for v in monthly_full["Change%"].fillna(0)],
        marker_line_width=0,
        hovertemplate="<b>%{x}</b><br>%{y:.1f}%<extra></extra>",
    ))
    fig_pct.add_hline(y=0, line_color="#666", line_width=1)
    fig_pct.update_layout(
        xaxis_title=None, yaxis_title="%",
        plot_bgcolor="white", paper_bgcolor="white",
        showlegend=False,
        margin=dict(t=20, b=40),
    )
    fig_pct.update_xaxes(showgrid=False)
    fig_pct.update_yaxes(gridcolor="#f0f0f0")
    st.plotly_chart(fig_pct, use_container_width=True)


# ═══════════════════════════════════════════════════════════════════════════════
# TAB 5 — RAW DATA
# ═══════════════════════════════════════════════════════════════════════════════
with tab_raw:
    st.header("Raw Transactions")

    search = st.text_input("Search comments or category", "")
    view_df = df.copy()
    if search:
        mask = (
            view_df["Comments"].str.contains(search, case=False, na=False) |
            view_df["Category"].str.contains(search, case=False, na=False)
        )
        view_df = view_df[mask]

    view_df["Date"] = view_df["Date"].dt.strftime("%d %b %Y")
    view_df["Cost"] = view_df["Cost"].apply(lambda x: f"£{x:.2f}")

    st.dataframe(
        view_df[["Date","Month","DayOfWeek","Category","Group","Cost","Comments"]],
        use_container_width=True,
        hide_index=True,
    )
    st.caption(f"{len(view_df):,} transactions shown")
