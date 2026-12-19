(function () {
  'use strict';

  let topVideosChart = null;
  let viewsLineChart = null;
  let currentPeriod = '7d';

  function truncateLabel(text, max = 18) {
    const str = String(text || '');
    return str.length > max ? `${str.slice(0, max - 1)}…` : str;
  }

  function showError(msg) {
    const el = document.getElementById('dashboard-error');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
  }

  function renderSummary(summary) {
    document.getElementById('kpi-total-videos').textContent = window.UI.formatNumber(summary.totalVideos);
    document.getElementById('kpi-videos-meta').textContent = `${window.UI.formatNumber(summary.newVideosThisMonth)} added this month`;

    document.getElementById('kpi-total-views').textContent = window.UI.formatNumber(summary.totalViews);
    document.getElementById('kpi-storage-used').textContent = window.UI.formatBytes(summary.storageBytes);

    document.getElementById('kpi-total-users').textContent = window.UI.formatNumber(summary.totalUsers);
    document.getElementById('kpi-users-meta').textContent = `${window.UI.formatNumber(summary.activeUsers)} active accounts`;

    const chips = document.getElementById('status-breakdown-chips');
    if (chips) {
      chips.innerHTML = `
        <span class="badge badge-published">${window.UI.formatNumber(summary.publishedVideos)} Published</span>
        <span class="badge badge-draft">${window.UI.formatNumber(summary.draftVideos)} Draft</span>
        <span class="badge badge-archived">${window.UI.formatNumber(summary.archivedVideos)} Archived</span>
      `;
    }
  }

  function renderTopVideosChartAndTable(items) {
    const wrap = document.getElementById('top-videos-chart-wrap');
    const empty = document.getElementById('top-videos-empty');
    const tbody = document.getElementById('top-videos-tbody');

    if (!items || items.length === 0) {
      wrap.hidden = true;
      empty.hidden = false;
      tbody.innerHTML = '<tr><td colspan="6" class="state-box">No videos found.</td></tr>';
      if (topVideosChart) {
        topVideosChart.destroy();
        topVideosChart = null;
      }
      return;
    }

    wrap.hidden = false;
    empty.hidden = true;

    tbody.innerHTML = items.map((v, idx) => `
      <tr>
        <td class="text-muted">${idx + 1}</td>
        <td class="video-title-cell">
          <a href="/videos/${v.id}/edit" class="video-title-text">${window.UI.escapeHtml(v.title)}</a>
        </td>
        <td>${window.UI.escapeHtml(v.category_name || 'Uncategorized')}</td>
        <td>${window.UI.renderStatusBadge(v.status)}</td>
        <td class="text-right nowrap"><strong>${window.UI.formatNumber(v.views)}</strong></td>
        <td class="text-right nowrap text-muted">${window.UI.formatBytes(v.file_size)}</td>
      </tr>
    `).join('');

    if (typeof window.Chart === 'undefined') return;

    const canvas = document.getElementById('top-videos-chart');
    if (topVideosChart) topVideosChart.destroy();

    topVideosChart = new window.Chart(canvas, {
      type: 'bar',
      data: {
        labels: items.map((v) => truncateLabel(v.title, 16)),
        datasets: [
          {
            label: 'Views',
            data: items.map((v) => Number(v.views || 0)),
            backgroundColor: '#2563EB',
            hoverBackgroundColor: '#1D4ED8',
            borderRadius: 6,
            maxBarThickness: 36
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111827',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              title: (ctx) => items[ctx[0].dataIndex].title,
              label: (ctx) => ` Views: ${window.UI.formatNumber(ctx.parsed.y)}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#6B7280', font: { size: 11 }, maxRotation: 35, minRotation: 0 }
          },
          y: {
            beginAtZero: true,
            grid: { color: '#F3F4F6' },
            ticks: {
              color: '#6B7280',
              font: { size: 11 },
              callback: (val) => window.UI.formatNumber(val)
            }
          }
        }
      }
    });
  }

  function renderViewsLineChart(payload) {
    const wrap = document.getElementById('views-line-chart-wrap');
    const empty = document.getElementById('views-line-empty');
    const subtitle = document.getElementById('views-period-subtitle');

    const periodLabels = {
      '7d': 'Last 7 days',
      '30d': 'Last 30 days',
      '12m': 'Last 12 months'
    };
    subtitle.textContent = `${periodLabels[payload.period] || 'Selected period'} • ${window.UI.formatNumber(payload.total)} total views`;

    const series = payload.series || [];
    if (series.length === 0 || payload.total === 0) {
      wrap.hidden = true;
      empty.hidden = false;
      if (viewsLineChart) {
        viewsLineChart.destroy();
        viewsLineChart = null;
      }
      return;
    }

    wrap.hidden = false;
    empty.hidden = true;

    if (typeof window.Chart === 'undefined') return;

    const canvas = document.getElementById('views-line-chart');
    if (viewsLineChart) viewsLineChart.destroy();

    viewsLineChart = new window.Chart(canvas, {
      type: 'line',
      data: {
        labels: series.map((pt) => pt.label),
        datasets: [
          {
            label: 'Views',
            data: series.map((pt) => Number(pt.views || 0)),
            borderColor: '#2563EB',
            backgroundColor: 'rgba(37, 99, 235, 0.08)',
            borderWidth: 2,
            fill: true,
            tension: 0.3,
            pointRadius: payload.period === '30d' ? 2 : 3.5,
            pointHoverRadius: 5,
            pointBackgroundColor: '#FFFFFF',
            pointBorderColor: '#2563EB',
            pointBorderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#111827',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label: (ctx) => ` Views: ${window.UI.formatNumber(ctx.parsed.y)}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: '#6B7280',
              font: { size: 11 },
              maxTicksLimit: payload.period === '30d' ? 10 : 12
            }
          },
          y: {
            beginAtZero: true,
            grid: { color: '#F3F4F6' },
            ticks: {
              color: '#6B7280',
              font: { size: 11 },
              precision: 0,
              callback: (val) => window.UI.formatNumber(val)
            }
          }
        }
      }
    });
  }

  async function loadViewsPeriod(period) {
    currentPeriod = period;
    try {
      const res = await window.API.get(`/api/dashboard/views?period=${encodeURIComponent(period)}`);
      if (currentPeriod === period) {
        renderViewsLineChart(res.data);
      }
    } catch (err) {
      showError(err.message || 'Failed to load views trend.');
    }
  }

  function wirePeriodSelector() {
    const selector = document.getElementById('period-selector');
    if (!selector) return;
    selector.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        const period = btn.dataset.period;
        if (!period || period === currentPeriod) return;
        selector.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        loadViewsPeriod(period);
      });
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const user = await window.UI.requireSession({
      adminOnly: true,
      activeNav: 'dashboard',
      breadcrumbs: [{ label: 'Dashboard' }]
    });
    if (!user) return;

    wirePeriodSelector();

    try {
      const [summaryRes, topRes, viewsRes] = await Promise.all([
        window.API.get('/api/dashboard/summary'),
        window.API.get('/api/dashboard/top-videos?limit=10'),
        window.API.get(`/api/dashboard/views?period=${currentPeriod}`)
      ]);
      renderSummary(summaryRes.data);
      renderTopVideosChartAndTable(topRes.data.items);
      renderViewsLineChart(viewsRes.data);
    } catch (err) {
      showError(err.message || 'Failed to load dashboard data.');
    }
  });
})();
