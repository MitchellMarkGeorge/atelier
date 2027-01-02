# runner-server

Opens a runner to the app on the same computer, and to nobody else. tRPC for requests, and a WebSocket for the live stream.

## Who gets in

It listens on 127.0.0.1, on a port the system picks each time. Any program on the computer can reach a port, and any web page can make a browser try, so each request is asked three things before its body is read:

| Question                                               | Who it stops                                       |
| ------------------------------------------------------ | -------------------------------------------------- |
| Is the **Host** this address?                          | A web page whose name was pointed at this computer |
| Is the **Origin** the app's window, when there is one? | Every other web page, also one that has the secret |
| Is the **secret** right?                               | Every program that was not given it                |

A browser cannot add a header to a WebSocket, so a socket opens with a ticket in its address instead. The app asks for one with `socket.ticket`. It works once, within ten seconds.

The secret is not a wall against code that runs as the same user with no sandbox: such code can read the app's memory. The sandbox around the agent's commands is that wall.

## The stream

A client sends `hello`, then `session.follow` with the last event it holds. It gets everything after that from the store, then `session.current`, then each event as it happens. There are no gaps and no repeats: an event is passed on live only when the store has nothing older to send. A client that reads too slowly is read to from the store again, so it loses nothing and the runner holds nothing for it.

If the event a client holds is not in this runner's history, which happens after a backup is restored, it gets `session.reset` and then everything.

Saved events may be missed by nobody. `session.live` may: it is what a running command says, for whoever has that step open.
