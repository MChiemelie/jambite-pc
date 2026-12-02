# Asset manifest — PC ↔ mobile parity

Rows are byte-identical copies verified by SHA-256 on both sides. `computer.png` already existed in PC at the same hash and was reused rather than duplicated.

| PC path                            | Mobile source                | SHA-256                                                            | Role                                                       |
| ---------------------------------- | ---------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------- |
| `public/images/book.png`           | `assets/images/book.png`     | `7575f9483ba5a144d5edcf9cfbbbe41223af4093ec9284779d9668f38d87b1af` | Word-of-day empty illustration / subject labels            |
| `public/images/calender.png`       | `assets/images/calender.png` | `1379bf1c4b9b80104c725902592601a1985e7864d23e5189bb891cefc1ee28b2` | History empty + streak total days                          |
| `public/images/chart.png`          | `assets/images/chart.png`    | `359a3bdc92c06aed3af5aee76e52a65669ed4cf0b62117d46d75674be02e181a` | Dashboard/Analytics error + analytics empty                |
| `public/images/clock.png`          | `assets/images/clock.png`    | `e89fa1a378bb80de67b76881fd1598ecc76e26b450d3814245ae7926d1881fcd` | History duration + Time card                               |
| `public/images/crown.png`          | `assets/images/crown.png`    | `80bccb2cfe83e611fb35dc20364ce21812a062d64c89cc8a32a888c13c20e92c` | Strongest subject + streak best                            |
| `public/images/flag.png`           | `assets/images/flag.png`     | `1c4dcdc98456e4d6d8f9da9755c84858b226ee2dc5e9746897ef414dcbfe2f67` | Saved session status                                       |
| `public/images/flash.png`          | `assets/images/flash.png`    | `7711bfbc0aeb0d3a4dfcd86b67498b74c901bba5b705422071dc89a47c88cf04` | Speed metric                                               |
| `public/images/mic.png`            | `assets/images/mic.png`      | `0757498861d1c289ba324a131eab6180df17b689ef2e44a3184b8045d144c343` | Word of the Day                                            |
| `public/images/pencil.png`         | `assets/images/pencil.png`   | `1aed091ed498693b2a60d8903bd53b93fe2a5f6d1e2502c5028fbed765ecd25f` | Answered / attempts / questions practised                  |
| `public/images/target.png`         | `assets/images/target.png`   | `77361946fab703d4b0225c14483976d3267c8205745468a4801b17362d6f1adb` | Accuracy metric and cards                                  |
| `public/images/tick.png`           | `assets/images/tick.png`     | `6791217cd322f5ba97aa064fba09766c54693180376df98641a4d61899ec47e4` | Completed status / best score                              |
| `public/images/icons/computer.png` | `assets/images/computer.png` | `3ff1b98175cf61454b009ae011b1e1df5f8e081ddc75882d2ab7d478810429d1` | Practices metric / history session / recent sessions       |
| `public/images/user.png`           | `assets/images/user.png`     | `5e72c36d0f99adceedc051a3eb46051df49dfff2c83fa624b3528420f6e08543` | Account heading / not-signed-in empty                      |
| `public/images/trash.png`          | `assets/images/trash.png`    | `1d53b4ea4362c26e283a9d288d969f93f1f6883335782045929565f08cbf0f72` | Account Session section                                    |
| `public/images/trophy.png`         | `assets/images/trophy.png`   | `6964256feeb766acee5de27f712bd1e95dd1603dc3e3819aa3dcaaa818650429` | Leaderboard heading                                        |
| `public/images/icons/wifi.png`     | `assets/images/wifi.png`     | `c3117ed6c22fd98d831fb43468424a989ccf466709683783fbc6e0b542fa9407` | Leaderboard offline empty (already present, hash verified) |