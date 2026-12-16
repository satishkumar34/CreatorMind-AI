# Manual testing checklist

Run with real credentials; `check_foundry.py` should pass first.

- [ ] Landing page on desktop and phone; nav links scroll; Get Started and Login work
- [ ] Register, log out, log in; wrong password shows an error; `/app` redirects when logged out
- [ ] Captions: generate, edit, copy, save, regenerate one, regenerate all
- [ ] Captions with "Research the web first": sources appear and open
- [ ] Hashtags: four groups, copy one group, copy all, save
- [ ] Description: short, medium, long; emojis and hashtags off
- [ ] Titles: all four formats
- [ ] Script: 15, 30, 45 and 60 seconds; scene times add up
- [ ] Ideas: count matches
- [ ] Repurpose: three tabs with clearly different text
- [ ] Hindi and Punjabi output reads naturally
- [ ] Assistant: follow-up ("make it shorter") keeps context
- [ ] Assistant with web search: cites sources
- [ ] Assistant with code interpreter: upload a CSV, ask for a chart, download it
- [ ] Assistant: "save that to my library", then find it in the library
- [ ] Library: search, both filters, edit, copy, delete with confirmation
- [ ] Settings: preferences pre-fill the generators; light theme; change password
- [ ] Second account sees none of the first account's data
- [ ] Wrong AZURE_AI_KEY shows a clear error and no fake content
