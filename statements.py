"""Conservative text statement extraction. Never persist original bytes."""

import re, io, pdfplumber
from datetime import datetime

rules = {
    "Salary": "salary|payroll",
    "Food": "restaurant|zomato|swiggy|food|cafe|grocery",
    "Rent": "rent",
    "Travel": "uber|ola |rail|irctc|petrol",
    "EMI": "emi|instalment",
    "Entertainment": "netflix|cinema|spotify",
    "Utilities": "electric|water|mobile|broadband",
    "Shopping": "amazon|flipkart|shopping",
}


def parse(raw):
    rows = []
    with pdfplumber.open(io.BytesIO(raw)) as doc:
        for page in doc.pages:
            for line in (page.extract_text() or "").splitlines():
                m = re.match(r"^(\d{1,4}[-/.]\d{1,2}[-/.]\d{2,4})\s+(.*)", line)
                if not m:
                    continue
                day = ""
                for fmt in ("%d-%m-%Y", "%Y-%m-%d", "%d-%m-%y"):
                    try:
                        day = (
                            datetime.strptime(re.sub("[/.]", "-", m[1]), fmt)
                            .date()
                            .isoformat()
                        )
                        break
                    except ValueError:
                        pass
                rest = m[2].replace("₹", "")
                amounts = list(
                    re.finditer(
                        r"(?<!\S)([+-]?[\d,]+(?:\.\d{1,2})?)(?:\s*(CR|DR|Credit|Debit)\b)?(?=\s|$)",
                        rest,
                        re.I,
                    )
                )
                item = next(
                    (a for a in amounts if a[2]), amounts[0] if amounts else None
                )
                note = (rest[: item.start()] if item else rest).strip()[:100]
                cat = next(
                    (k for k, v in rules.items() if re.search(v, note, re.I)), "Other"
                )
                flag = (item[2] or "").lower() if item else ""
                amount = (
                    abs(float(item[1].replace(",", "")))
                    if item and item[1].replace(",", "").strip("+-")
                    else 0
                )
                credit = flag in ("cr", "credit") or (
                    not flag
                    and (
                        cat == "Salary"
                        or re.search(r"\b(cr|credit)\b", note, re.I)
                        or (item and item[1].startswith("+"))
                    )
                )
                rows.append(
                    dict(
                        date=day,
                        amount=amount,
                        note=note,
                        kind="Income" if credit else "Expense",
                        category=cat,
                        warning=(
                            "Verify amount and direction"
                            if len(amounts) != 1 or not flag or not note or not day
                            else ""
                        ),
                    )
                )
    return rows


def parse_csv(raw):
    import csv

    rows = []
    reader = csv.DictReader(io.StringIO(raw.decode("utf-8-sig")))
    if not set(["Date", "Description", "Category", "Type", "Amount"]).issubset(
        reader.fieldnames or []
    ):
        raise ValueError("Missing headers")
    for r in reader:
        if len(rows) >= 1000:
            raise ValueError("Too many rows")
        kind = r["Type"].strip().title()
        if kind not in {
            "Income",
            "Expense",
            "Savings",
            "Investment",
            "Withdrawal",
            "Repayment",
            "Loan",
        }:
            raise ValueError("Unknown entry type")
        rows.append(
            dict(
                date=r["Date"],
                note=r["Description"],
                category=r["Category"],
                kind=kind,
                amount=float(r["Amount"].replace(",", "")),
                warning="",
            )
        )
    return rows
