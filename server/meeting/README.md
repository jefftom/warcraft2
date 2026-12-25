# The meeting point on the internet

`wss://kingdoms-of-plastic.southcentralus.cloudapp.azure.com/play`: where players of both versions meet who aren't on one network.
It is `server/relay.js` with limits for strangers (`OPEN=1`), on a server of its own in Azure:

| | |
|---|---|
| Resource group | `kingdoms-of-plastic`, South Central US. Everything is in it, and nothing else |
| Server | `kingdoms-meet-1`, `Standard_B2pts_v2` (2 ARM cores, 1 GB), Ubuntu 24.04 |
| Open to the internet | ports 80 and 443. No SSH: it is looked after through `az vm run-command` |
| On it | Caddy, which has the certificate, in front of the program (`meeting.service`) |
| Costs | about 14 dollars a month (December 2026): 7.40 the server, the rest its disk and its address |

It runs no battle and keeps nothing: names, codes and orders are forgotten when a game ends, and no addresses are written down.

## After a change of the protocol or the rules' code

Players of another version of the protocol are turned away, so the server has to go along with what the players have. Push, then:

```sh
az vm run-command invoke -g kingdoms-of-plastic -n kingdoms-meet-1 --command-id RunShellScript \
  --scripts @server/meeting/setup.sh --parameters kingdoms-of-plastic.southcentralus.cloudapp.azure.com <branch>
```

While somebody plays, that changes nothing and says so; `now` as a third parameter does it anyway, and ends their games.
`node server/meeting/check.mjs` then plays a short match over it.

## If something is wrong

The same command with `--scripts "journalctl -u meeting -n 50 --no-pager"` shows what the program said,
`"curl -s http://127.0.0.1:8081/now"` how many are there. If it falls, it starts anew by itself after two seconds; matches are lost then.
To give it up: `az group delete -n kingdoms-of-plastic`.
