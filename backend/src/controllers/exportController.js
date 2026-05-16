const XLSX   = require('xlsx');
const PDFDoc = require('pdfkit');
const { query }          = require('../config/db');
const { error }          = require('../utils/response');

// ── Shared: fetch attendance data ─────────────────────────
const fetchAttendanceData = async (userId, month, role, managerId) => {
  let whereClause = '';
  let params      = [];

  if (role === 'employee') {
    // Employee: only own records
    params      = [userId, `${month}-01`];
    whereClause = `WHERE a.user_id = $1
                     AND a.date >= DATE_TRUNC('month', $2::DATE)
                     AND a.date <  DATE_TRUNC('month', $2::DATE) + INTERVAL '1 month'`;
  } else if (role === 'manager') {
    // Manager: own team
    params      = [managerId, `${month}-01`];
    whereClause = `WHERE u.manager_id = $1
                     AND a.date >= DATE_TRUNC('month', $2::DATE)
                     AND a.date <  DATE_TRUNC('month', $2::DATE) + INTERVAL '1 month'`;
  } else {
    // Admin: everyone
    params      = [`${month}-01`];
    whereClause = `WHERE a.date >= DATE_TRUNC('month', $1::DATE)
                     AND a.date <  DATE_TRUNC('month', $1::DATE) + INTERVAL '1 month'`;
  }

  const result = await query(
    `SELECT
       u.first_name || ' ' || u.last_name AS employee_name,
       u.employee_code,
       d.name      AS department,
       a.date,
       a.check_in,
       a.check_out,
       a.hours_worked,
       a.status
     FROM attendance a
     JOIN users u       ON u.id = a.user_id
     LEFT JOIN departments d ON d.id = u.department_id
     ${whereClause}
     ORDER BY a.date ASC, u.first_name ASC`,
    params
  );

  return result.rows;
};

// ── Format helpers ─────────────────────────────────────────
const fmtDate = (d) => d ? new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '—';
const fmtTime = (d) => d ? new Date(d).toLocaleTimeString('en-IN', { hour:'2-digit', minute:'2-digit', hour12:true }) : '—';
const fmtStatus = (s) => ({ present:'Present', absent:'Absent', half_day:'Half Day', on_leave:'On Leave', holiday:'Holiday' }[s] || s);
const capitalize = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';

// ── Summary calculator ─────────────────────────────────────
const calcSummary = (rows) => ({
  total:    rows.length,
  present:  rows.filter(r => r.status === 'present').length,
  absent:   rows.filter(r => r.status === 'absent').length,
  half_day: rows.filter(r => r.status === 'half_day').length,
  on_leave: rows.filter(r => r.status === 'on_leave').length,
  total_hours: rows.reduce((s, r) => s + parseFloat(r.hours_worked || 0), 0).toFixed(1),
  attendance_pct: rows.length
    ? ((rows.filter(r => ['present','half_day','on_leave'].includes(r.status)).length / rows.length) * 100).toFixed(1)
    : '0.0',
});

// ── EXCEL EXPORT ───────────────────────────────────────────
/**
 * GET /api/export/attendance/excel?month=2026-05
 */
const exportExcel = async (req, res, next) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const { id: userId, role, id: managerId } = req.user;

    const rows = await fetchAttendanceData(userId, month, role, managerId);

    if (rows.length === 0) {
      return error(res, 'No attendance data found for this period.', 404);
    }

    const monthLabel = new Date(`${month}-01`).toLocaleString('en-IN', { month: 'long', year: 'numeric' });

    // ── Sheet 1: Detailed records ──────────────────────────
    const detailData = [
      // Title rows
      [`ELAP — Attendance Report: ${monthLabel}`],
      [`Generated on: ${new Date().toLocaleString('en-IN')}`],
      [`Role: ${capitalize(role)}`],
      [],
      // Headers
      ['Employee Name', 'Emp Code', 'Department', 'Date', 'Check In', 'Check Out', 'Hours Worked', 'Status'],
    ];

    rows.forEach(r => {
      detailData.push([
        r.employee_name,
        r.employee_code || '—',
        r.department    || '—',
        fmtDate(r.date),
        fmtTime(r.check_in),
        fmtTime(r.check_out),
        r.hours_worked ? `${r.hours_worked}h` : '—',
        fmtStatus(r.status),
      ]);
    });

    const wsDetail = XLSX.utils.aoa_to_sheet(detailData);

    // Column widths
    wsDetail['!cols'] = [
      { wch: 22 }, { wch: 12 }, { wch: 18 }, { wch: 14 },
      { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 12 },
    ];

    // Style header row (row index 4 = row 5)
    const headerRow = 4;
    ['A','B','C','D','E','F','G','H'].forEach(col => {
      const cell = wsDetail[`${col}${headerRow + 1}`];
      if (cell) {
        cell.s = {
          font:   { bold: true, color: { rgb: 'FFFFFF' } },
          fill:   { fgColor: { rgb: '1A3E6B' } },
          alignment: { horizontal: 'center' },
        };
      }
    });

    // ── Sheet 2: Summary ───────────────────────────────────
    // Group by employee
    const byEmployee = {};
    rows.forEach(r => {
      if (!byEmployee[r.employee_name]) {
        byEmployee[r.employee_name] = { code: r.employee_code, dept: r.department, rows: [] };
      }
      byEmployee[r.employee_name].rows.push(r);
    });

    const summaryData = [
      [`ELAP — Attendance Summary: ${monthLabel}`],
      [`Generated on: ${new Date().toLocaleString('en-IN')}`],
      [],
      ['Employee', 'Emp Code', 'Department', 'Present', 'Absent', 'Half Day', 'On Leave', 'Total Hours', 'Attendance %'],
    ];

    Object.entries(byEmployee).forEach(([name, data]) => {
      const s = calcSummary(data.rows);
      summaryData.push([
        name, data.code || '—', data.dept || '—',
        s.present, s.absent, s.half_day, s.on_leave,
        `${s.total_hours}h`, `${s.attendance_pct}%`,
      ]);
    });

    // Totals row
    const overall = calcSummary(rows);
    summaryData.push([]);
    summaryData.push([
      'TOTAL', '', '',
      overall.present, overall.absent, overall.half_day, overall.on_leave,
      `${overall.total_hours}h`, `${overall.attendance_pct}%`,
    ]);

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    wsSummary['!cols'] = [
      { wch: 22 }, { wch: 12 }, { wch: 18 },
      { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 10 },
      { wch: 14 }, { wch: 14 },
    ];

    // ── Workbook ───────────────────────────────────────────
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');
    XLSX.utils.book_append_sheet(wb, wsDetail,  'Detailed Records');

    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    const filename = `ELAP_Attendance_${month}.xlsx`;
    res.setHeader('Content-Type',        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length',      buffer.length);
    return res.send(buffer);

  } catch (err) {
    next(err);
  }
};

// ── PDF EXPORT ─────────────────────────────────────────────
/**
 * GET /api/export/attendance/pdf?month=2026-05
 */
const exportPDF = async (req, res, next) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const { id: userId, role, id: managerId } = req.user;

    const rows = await fetchAttendanceData(userId, month, role, managerId);

    if (rows.length === 0) {
      return error(res, 'No attendance data found for this period.', 404);
    }

    const monthLabel = new Date(`${month}-01`).toLocaleString('en-IN', { month: 'long', year: 'numeric' });
    const overall    = calcSummary(rows);
    const filename   = `ELAP_Attendance_${month}.pdf`;

    res.setHeader('Content-Type',        'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    const doc = new PDFDoc({ margin: 40, size: 'A4' });
    doc.pipe(res);

    // ── Colors ────────────────────────────────────────────
    const DARK_BLUE  = '#1A3E6B';
    const MID_BLUE   = '#2563AB';
    const LIGHT_BLUE = '#EFF6FF';
    const TEAL       = '#0F766E';
    const GRAY       = '#64748B';
    const DARK       = '#1E293B';
    const WHITE      = '#FFFFFF';
    const GREEN      = '#166534';
    const GREEN_BG   = '#DCFCE7';
    const RED        = '#991B1B';
    const RED_BG     = '#FEE2E2';
    const AMBER      = '#92400E';
    const AMBER_BG   = '#FEF3C7';

    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const margin = 40;
    const contentW = pageW - margin * 2;

    // ── Header banner ──────────────────────────────────────
    doc.rect(0, 0, pageW, 90).fill(DARK_BLUE);

    // Logo circle
    doc.circle(65, 45, 22).fill(MID_BLUE);
    doc.fontSize(16).fillColor(WHITE).font('Helvetica-Bold').text('E', 57, 37);

    // Title
    doc.fontSize(20).fillColor(WHITE).font('Helvetica-Bold')
       .text('ELAP — Attendance Report', 100, 22);
    doc.fontSize(11).fillColor('#93C5FD').font('Helvetica')
       .text(`Employee Leave & Attendance Portal  ·  ${monthLabel}`, 100, 48);
    doc.fontSize(9).fillColor('#CBD5E1')
       .text(`Generated: ${new Date().toLocaleString('en-IN')}   ·   Role: ${capitalize(role)}`, 100, 66);

    // ── Summary cards ──────────────────────────────────────
    const cardY  = 108;
    const cardH  = 58;
    const cardW  = (contentW - 20) / 5;
    const cards  = [
      { label: 'Present',     value: overall.present,    bg: GREEN_BG,  fg: GREEN },
      { label: 'Absent',      value: overall.absent,     bg: RED_BG,    fg: RED   },
      { label: 'Half Day',    value: overall.half_day,   bg: AMBER_BG,  fg: AMBER },
      { label: 'On Leave',    value: overall.on_leave,   bg: LIGHT_BLUE,fg: MID_BLUE },
      { label: 'Attendance',  value: `${overall.attendance_pct}%`, bg: '#F0FDF4', fg: TEAL },
    ];

    cards.forEach((c, i) => {
      const x = margin + i * (cardW + 5);
      doc.roundedRect(x, cardY, cardW, cardH, 6).fill(c.bg);
      doc.fontSize(22).font('Helvetica-Bold').fillColor(c.fg)
         .text(String(c.value), x, cardY + 8, { width: cardW, align: 'center' });
      doc.fontSize(8).font('Helvetica').fillColor(GRAY)
         .text(c.label, x, cardY + 36, { width: cardW, align: 'center' });
    });

    // Total hours pill
    doc.roundedRect(margin, cardY + 66, 120, 22, 4).fill('#F1F5F9');
    doc.fontSize(9).font('Helvetica').fillColor(GRAY)
       .text(`Total hours worked: `, margin + 6, cardY + 72, { continued: true });
    doc.font('Helvetica-Bold').fillColor(DARK)
       .text(`${overall.total_hours}h`);

    // ── Section title ──────────────────────────────────────
    const tableY = cardY + 100;
    doc.rect(margin, tableY, contentW, 22).fill(DARK_BLUE);
    doc.fontSize(10).font('Helvetica-Bold').fillColor(WHITE)
       .text('Detailed Attendance Records', margin + 8, tableY + 6);

    // ── Table ──────────────────────────────────────────────
    const cols = [
      { label: 'Employee',     w: 120 },
      { label: 'Code',         w: 60  },
      { label: 'Date',         w: 80  },
      { label: 'Check In',     w: 65  },
      { label: 'Check Out',    w: 65  },
      { label: 'Hours',        w: 45  },
      { label: 'Status',       w: 60  },
    ];
    const totalW = cols.reduce((s, c) => s + c.w, 0);
    const scale  = contentW / totalW;
    const scaled = cols.map(c => ({ ...c, w: c.w * scale }));

    // Header row
    let curY = tableY + 22;
    doc.rect(margin, curY, contentW, 18).fill(MID_BLUE);
    let curX = margin;
    scaled.forEach(col => {
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor(WHITE)
         .text(col.label, curX + 4, curY + 5, { width: col.w - 4, align: 'left' });
      curX += col.w;
    });
    curY += 18;

    // Data rows
    const statusColors = {
      present:  { bg: '#F0FDF4', fg: GREEN },
      absent:   { bg: '#FEF2F2', fg: RED   },
      half_day: { bg: '#FFFBEB', fg: AMBER  },
      on_leave: { bg: '#EFF6FF', fg: MID_BLUE },
    };

    rows.forEach((row, idx) => {
      // Page break
      if (curY + 16 > pageH - margin) {
        doc.addPage();
        curY = margin;
        // Re-draw header on new page
        doc.rect(margin, curY, contentW, 18).fill(MID_BLUE);
        let hx = margin;
        scaled.forEach(col => {
          doc.fontSize(7.5).font('Helvetica-Bold').fillColor(WHITE)
             .text(col.label, hx + 4, curY + 5, { width: col.w - 4 });
          hx += col.w;
        });
        curY += 18;
      }

      const rowBg = idx % 2 === 0 ? WHITE : '#F8FAFC';
      doc.rect(margin, curY, contentW, 16).fill(rowBg);

      const sc = statusColors[row.status] || { bg: '#F8FAFC', fg: GRAY };
      const vals = [
        row.employee_name,
        row.employee_code || '—',
        fmtDate(row.date),
        fmtTime(row.check_in),
        fmtTime(row.check_out),
        row.hours_worked ? `${row.hours_worked}h` : '—',
        fmtStatus(row.status),
      ];

      curX = margin;
      vals.forEach((val, vi) => {
        const col = scaled[vi];
        if (vi === vals.length - 1) {
          // Status pill
          doc.roundedRect(curX + 3, curY + 3, col.w - 8, 10, 3).fill(sc.bg);
          doc.fontSize(6.5).font('Helvetica-Bold').fillColor(sc.fg)
             .text(val, curX + 3, curY + 5, { width: col.w - 8, align: 'center' });
        } else {
          doc.fontSize(7.5).font('Helvetica').fillColor(DARK)
             .text(val, curX + 4, curY + 4, { width: col.w - 6, ellipsis: true });
        }
        curX += col.w;
      });

      // Row border
      doc.moveTo(margin, curY + 16).lineTo(margin + contentW, curY + 16)
         .strokeColor('#E2E8F0').lineWidth(0.3).stroke();

      curY += 16;
    });

    // ── Footer on last page ────────────────────────────────
    doc.rect(0, pageH - 36, pageW, 36).fill('#F1F5F9');
    doc.fontSize(8).font('Helvetica').fillColor(GRAY)
       .text(
         `ELAP — Employee Leave & Attendance Portal  ·  Confidential  ·  ${rows.length} record(s)  ·  ${monthLabel}`,
         margin, pageH - 22, { align: 'center', width: contentW }
       );

    doc.end();

  } catch (err) {
    next(err);
  }
};

module.exports = { exportExcel, exportPDF };
