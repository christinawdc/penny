"""Finny 4 export schema and validation adapted from its finance.py."""
from datetime import date
from typing import Annotated, Literal
from pydantic import BaseModel, Field, StringConstraints
import calendar

Money = Annotated[float, Field(ge=0, le=1e10, allow_inf_nan=False)]
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]
Month = Annotated[str, Field(pattern=r"^20[0-9]{2}-(0[1-9]|1[012])$")]


class Account(BaseModel):
    name: Name
    value: Money


class Tx(BaseModel):
    name: Name
    cat: Name
    date: str
    acc: int
    to: int = 0
    type: Literal["Income", "Expense", "Transfer"]
    amount: Money


class Goal(BaseModel):
    name: Name
    due: Month
    saved: Money
    target: Money
    pay: Money


class Plan(BaseModel):
    accounts: list[Account] = Field(min_length=1, max_length=40)
    goals: list[Goal] = Field(max_length=60)
    tx: list[Tx] = Field(max_length=3000)
    reserve: Money | None
    debt: Money | None
    emi: Money | None
    assets: Money
    limit: float = Field(ge=0, le=100)
    allow: bool


def validate(data, today):
    d = Plan.model_validate(data).model_dump()
    accounts = d["accounts"]
    if len(set(x["name"].casefold() for x in accounts)) != len(accounts):
        raise ValueError("Duplicate account")
    for x in d["tx"]:
        if not 0 <= x["acc"] < len(accounts) or (
            x["type"] == "Transfer"
            and (x["acc"] == x["to"] or not 0 <= x["to"] < len(accounts))
        ):
            raise ValueError("Check accounts")
        if (
            date.fromisoformat(x["date"]).isoformat() != x["date"]
            or x["date"] > today
            or not x["amount"]
            or round(x["amount"], 2) != x["amount"]
        ):
            raise ValueError("Invalid date or amount")
    if any(g["target"] <= 0 or g["target"] < g["saved"] for g in d["goals"]):
        raise ValueError("Check goals")
    return d


def convert(source, today):
    data = validate(source, today)
    rows = [
        dict(date=t["date"], kind=t["type"], category=t["cat"],
             amount=t["amount"], note=t["name"])
        for t in data["tx"] if t["type"] != "Transfer"
    ]
    goals = []
    names = set()
    for g in data["goals"]:
        name = g["name"]
        suffix = 1
        while name.casefold() in names:
            suffix += 1
            name = g["name"][:74] + f" ({suffix})"
        names.add(name.casefold())
        last = calendar.monthrange(*map(int, g["due"].split("-")))[1]
        goals.append(dict(name=name, date=f"{g['due']}-{last}", target=g["target"],
                          saved=g["saved"], priority=len(goals)+1))
    profile = dict(cash=sum(round(a["value"]*100) for a in data["accounts"])/100,
                   invest=data["assets"], debt=data["debt"] or 0, emi=data["emi"] or 0)
    data["allow"] = False
    return profile, rows, goals, data
