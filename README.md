# Malaysian Beyblade X events

This unofficial calendar checks public listings daily at about 06:17 Malaysia time (22:17 UTC). Scheduled runs may be delayed. Verify dates, prices and registration with the original organizers.

The four sources are [KSGB](https://www.kelabgasingbeyblade.my/battle-arenas), [QueueX Malaysia](https://queuex.co/tournaments?country=MY&status=upcoming), [Atlas Gamers](https://atlasgamers.com/events/) and [X Knights](https://xknightsglobal.com/events).

Each source in [events.json](events.json) has its own UTC check time. Event dates and times are local to Malaysia. Transient failures get one retry. Access denials and rate limits wait until the next run. A failed source retains its previous results and timestamp. All four failures leave the file untouched.

The KSGB site declined access from the hosted runner during setup. Check the timestamp for that source and the official link above. A successful workflow can include a mix of fresh and retained results.

Run locally with Node.js 24 using `node --test test.mjs` and `node refresh.mjs`. The workflow also supports manual runs from the Actions tab.
