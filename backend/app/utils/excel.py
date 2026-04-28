import io
from datetime import datetime
from typing import Any

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
from fastapi.responses import StreamingResponse


def build_attendance_excel(event_title: str, rows: list[dict[str, Any]]) -> StreamingResponse:
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Attendance"

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill(start_color="2563EB", end_color="2563EB", fill_type="solid")
    center = Alignment(horizontal="center", vertical="center")

    headers = ["#", "Name", "NIC", "Email", "RSVP Status", "Attended", "Attended At"]
    ws.append(headers)

    for col_idx, _ in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = center

    for i, row in enumerate(rows, start=1):
        attended_at = row.get("attended_at")
        attended_at_str = (
            attended_at.strftime("%Y-%m-%d %H:%M:%S") if isinstance(attended_at, datetime) else ""
        )
        ws.append([
            i,
            row.get("name", ""),
            row.get("nic", ""),
            row.get("email", ""),
            row.get("rsvp_status", ""),
            "Yes" if row.get("is_attended") else "No",
            attended_at_str,
        ])

    col_widths = [5, 30, 20, 35, 15, 10, 22]
    for col_idx, width in enumerate(col_widths, start=1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(col_idx)].width = width

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    safe_title = "".join(c if c.isalnum() or c in " _-" else "_" for c in event_title)
    filename = f"attendance_{safe_title}.xlsx"

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
