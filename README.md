# Malaysian Beyblade X events

This unofficial calendar checks public listings daily at about 06:17 Malaysia time (22:17 UTC). Scheduled runs may be delayed. Verify dates, prices and registration with the original organizers.

The four sources are [KSGB](https://www.kelabgasingbeyblade.my/battle-arenas), [QueueX Malaysia](https://queuex.co/tournaments?country=MY&status=upcoming), [Atlas Gamers](https://atlasgamers.com/events/) and [X Knights](https://xknightsglobal.com/events).

Each source in [events.json](events.json) has its own UTC check time. Event dates and times are local to Malaysia. If a check fails twice, that source keeps its previous results and timestamp. All four failures leave the file untouched. This repository contains only public calendar data, parsers and their update workflow.

Run locally with Node.js 24 using `node --test test.mjs` and `node refresh.mjs`. The workflow also supports manual runs from the Actions tab.
