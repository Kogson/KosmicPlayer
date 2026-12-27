// SPDX-License-Identifier: GPL-3.0-only

//! The settings page of KosmicPlayer, the media popup of the bar. Its own window and Kosmic show it.
//! The popup watches the same settings and follows every change right away.

use std::{
    process::{ChildStdin, Command, Stdio},
    time::Duration,
};

use cosmic::{
    Element,
    app::Task,
    cosmic_config::{self, CosmicConfigEntry, cosmic_config_derive::CosmicConfigEntry},
    cosmic_theme::palette::{FromColor, Srgb},
    iced::{
        Alignment, Color, Length, Subscription, futures::channel::oneshot, widget::text::Wrapping,
    },
    widget::{
        self,
        color_picker::{ColorPickerModel, ColorPickerUpdate, color_button},
        settings,
    },
};

pub const APP_ID: &str = "io.github.kogson.KosmicPlayer";
const QUALITIES: [u32; 6] = [144, 240, 360, 480, 720, 1080];
const QUALITY_NAMES: [&str; 6] = ["144p", "240p", "360p", "480p", "720p", "1080p"];

/// Each one is a file of its own. The popup reads them as JSON, so only types that RON writes the same way fit in here.
#[derive(Debug, Clone, PartialEq, CosmicConfigEntry)]
#[version = 1]
pub struct Look {
    /// "#RRGGBB"
    accent: String,
    /// 0 to 1
    see_through: f32,
    animations: bool,
    video: bool,
    quality: u32,
    /// Pixels between the bar and the popup
    distance: u32,
}

impl Default for Look {
    // the same as in the popup's load()
    fn default() -> Self {
        Self {
            accent: "#8FC7FF".into(),
            see_through: 0.54,
            animations: true,
            video: true,
            quality: 480,
            distance: 8,
        }
    }
}

impl Look {
    fn color(&self) -> Color {
        self.accent
            .parse()
            .unwrap_or(Color::from_rgb8(0x8F, 0xC7, 0xFF))
    }
}

fn hex(color: Color) -> String {
    let [red, green, blue, _] = color.into_rgba8();
    format!("#{red:02X}{green:02X}{blue:02X}")
}

fn picker(color: Color) -> ColorPickerModel {
    ColorPickerModel::new("Hex", "RGB", None, Some(color))
}

#[derive(Debug, Clone)]
pub enum Message {
    Set(Look),
    ShowPicker(bool),
    Picker(ColorPickerUpdate),
    Save,
    /// The settings on the disk are different now, maybe from another window.
    Changed,
    Player,
    PlayerClosed,
}

pub struct Page {
    /// `None` when the settings folder can't be used
    config: Option<cosmic_config::Config>,
    look: Look,
    picker: ColorPickerModel,
    show_picker: bool,
    save_pending: bool,
    problem: Option<String>,
    player_open: bool,
    /// The popup that was opened from here stays until this is dropped, however this program ends.
    player: Option<ChildStdin>,
}

impl Page {
    /// What a widget sends for a new value.
    fn set<T: 'static>(
        &self,
        set: fn(&mut Look, T),
    ) -> impl Fn(T) -> Message + Clone + 'static + use<T> {
        let look = self.look.clone();
        move |value| {
            let mut look = look.clone();
            set(&mut look, value);
            Message::Set(look)
        }
    }

    /// Saves at most every 50 ms, so dragging a slider stays smooth.
    fn change(&mut self, look: Look) -> Task<Message> {
        self.look = look;
        if std::mem::replace(&mut self.save_pending, true) {
            return Task::none();
        }
        cosmic::task::future(async {
            tokio::time::sleep(Duration::from_millis(50)).await;
            Message::Save
        })
    }

    fn save(&mut self) {
        self.save_pending = false;
        if let Some(config) = &self.config {
            self.problem = self
                .look
                .write_entry(config)
                .err()
                .map(|err| format!("Your changes could not be saved: {err}"));
        }
    }

    fn open_player(&mut self) -> std::io::Result<Task<Message>> {
        let home = std::env::home_dir().unwrap_or_default();
        let mut child = Command::new(home.join(".local/share/kosmicplayer/kosmicplayer"))
            .arg("--stay")
            .stdin(Stdio::piped())
            .spawn()?;
        self.player = child.stdin.take();
        self.player_open = true;
        let (closed, wait) = oneshot::channel::<()>();
        std::thread::spawn(move || {
            let _ = child.wait();
            drop(closed);
        });
        Ok(cosmic::task::future(async {
            let _ = wait.await;
            Message::PlayerClosed
        }))
    }

    pub fn new() -> Self {
        let (config, problem) = match cosmic_config::Config::new(APP_ID, Look::VERSION) {
            Ok(config) => (Some(config), None),
            Err(err) => (None, Some(format!("Your settings can't be opened: {err}"))),
        };
        let look = config.as_ref().map_or_else(Look::default, |config| {
            Look::get_entry(config).unwrap_or_else(|(_broken, look)| look)
        });
        Self {
            config,
            picker: picker(look.color()),
            look,
            show_picker: false,
            save_pending: false,
            problem,
            player_open: false,
            player: None,
        }
    }

    pub fn update(&mut self, message: Message) -> Task<Message> {
        match message {
            Message::Set(look) => {
                if look.accent != self.look.accent {
                    self.picker = picker(look.color());
                    self.show_picker = false;
                }
                self.change(look)
            }
            Message::ShowPicker(show) => {
                self.show_picker = show;
                Task::none()
            }
            Message::Picker(update) => {
                let live = match &update {
                    ColorPickerUpdate::ActiveColor(hsv) => {
                        Some(Color::from(Srgb::from_color(*hsv)))
                    }
                    _ => None,
                };
                let task = self.picker.update(update);
                // typed colors only count once they are confirmed
                let accent = live
                    .or(self.picker.get_applied_color())
                    .map_or_else(|| self.look.accent.clone(), hex);
                if accent == self.look.accent {
                    return task;
                }
                let look = Look {
                    accent,
                    ..self.look.clone()
                };
                Task::batch([task, self.change(look)])
            }
            Message::Save => {
                self.save();
                Task::none()
            }
            Message::Changed => {
                if !self.save_pending
                    && let Some(config) = &self.config
                {
                    let look = Look::get_entry(config).unwrap_or_else(|(_broken, look)| look);
                    if look.accent != self.look.accent {
                        self.picker = picker(look.color());
                    }
                    self.look = look;
                }
                Task::none()
            }
            Message::Player if self.player_open => {
                self.player = None;
                Task::none()
            }
            Message::Player => self.open_player().unwrap_or_else(|err| {
                self.problem = Some(format!("The player can't be opened: {err}"));
                Task::none()
            }),
            Message::PlayerClosed => {
                self.player_open = false;
                self.player = None;
                Task::none()
            }
        }
    }

    /// Follows what another window changes.
    pub fn subscription(&self) -> Subscription<Message> {
        cosmic_config::config_subscription::<_, Look>(APP_ID, APP_ID.into(), Look::VERSION)
            .map(|_| Message::Changed)
    }

    /// Call this before the window closes.
    pub fn close(&mut self) {
        if self.save_pending {
            self.save();
        }
    }

    /// The button for the title bar.
    pub fn header(&self) -> Element<'_, Message> {
        let label = if self.player_open {
            "Close player"
        } else {
            "Open player"
        };
        widget::button::standard(label)
            .on_press(Message::Player)
            .into()
    }

    pub fn view(&self) -> Element<'_, Message> {
        let look = &self.look;
        let space = cosmic::theme::spacing();
        let value = |slider: Element<'static, Message>, text: String| {
            widget::row::with_capacity(2)
                .push(widget::container(slider).width(Length::Fixed(160.0)))
                .push(
                    widget::text::body(text)
                        .wrapping(Wrapping::None)
                        .width(Length::Fixed(60.0)),
                )
                .align_y(Alignment::Center)
                .spacing(space.space_xs)
        };

        let see_through = widget::slider(
            0.0..=1.0,
            look.see_through,
            self.set(|look, part| look.see_through = part),
        )
        .step(0.01);
        let distance = widget::slider(
            0..=200,
            look.distance,
            self.set(|look, pixels| look.distance = pixels),
        );
        let quality = widget::dropdown(
            QUALITY_NAMES.to_vec(),
            QUALITIES.iter().position(|q| *q == look.quality),
            self.set(|look, index: usize| look.quality = QUALITIES[index]),
        );

        let style = settings::section()
            .title("Look")
            .add(settings::item(
                "Accent color",
                color_button(
                    Some(Message::ShowPicker(!self.show_picker)),
                    Some(look.color()),
                    Length::FillPortion(12),
                )
                .width(Length::Fixed(48.0)),
            ))
            .add_maybe(self.show_picker.then(|| {
                widget::container(self.picker.builder(Message::Picker).build(
                    "Recent colors",
                    "Copy",
                    "Copied",
                ))
                .center_x(Length::Fill)
            }))
            .add(settings::item(
                "See-through",
                value(
                    see_through.into(),
                    format!("{:.0} %", look.see_through * 100.0),
                ),
            ))
            .add(
                settings::item::builder("Animations")
                    .toggler(look.animations, self.set(|look, on| look.animations = on)),
            );

        let youtube = settings::section()
            .title("YouTube")
            .add(
                settings::item::builder("Show video")
                    .description("Needs KosmicPlayer's browser extension")
                    .toggler(look.video, self.set(|look, on| look.video = on)),
            )
            .add(
                settings::item::builder("Highest quality")
                    .description("Changes on YouTube while the player is open")
                    .control(quality),
            );

        let position = settings::section().title("Position").add(settings::item(
            "Distance from the bar",
            value(distance.into(), format!("{} px", look.distance)),
        ));

        let reset = widget::button::standard("Reset to defaults")
            .on_press_maybe((*look != Look::default()).then(|| Message::Set(Look::default())));

        let mut page = Vec::with_capacity(5);
        if let Some(problem) = &self.problem {
            page.push(widget::warning(problem.as_str()).into());
        }
        page.extend([style.into(), youtube.into(), position.into(), reset.into()]);
        widget::scrollable(
            widget::container(settings::view_column(page)).padding([0, space.space_m]),
        )
        .height(Length::Fill)
        .into()
    }
}

impl Default for Page {
    fn default() -> Self {
        Self::new()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_popup_can_read_what_is_saved() {
        let folder = std::env::temp_dir().join(format!("kosmicplayer-{}", std::process::id()));
        let config =
            cosmic_config::Config::with_custom_path(APP_ID, Look::VERSION, folder.clone()).unwrap();
        Look::default().write_entry(&config).unwrap();
        let written = [
            ("accent", "\"#8FC7FF\""),
            ("see_through", "0.54"),
            ("animations", "true"),
            ("video", "true"),
            ("quality", "480"),
            ("distance", "8"),
        ];
        for (key, value) in written {
            let file = folder.join(format!("cosmic/{}/v1/{key}", APP_ID));
            assert_eq!(std::fs::read_to_string(file).unwrap(), value, "{key}");
        }
        let mine = Look {
            accent: hex(Color::from_rgb8(1, 0x20, 255)),
            see_through: 1.0,
            distance: 0,
            ..Look::default()
        };
        assert_eq!(mine.accent, "#0120FF");
        mine.write_entry(&config).unwrap();
        assert_eq!(Look::get_entry(&config).unwrap(), mine);
        std::fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn two_windows_keep_each_others_changes() {
        let folder = std::env::temp_dir().join(format!("kosmicplayer-two-{}", std::process::id()));
        let window = || Page {
            config: cosmic_config::Config::with_custom_path(APP_ID, 1, folder.clone()).ok(),
            look: Look::default(),
            ..Page::new()
        };
        let (mut one, mut two) = (window(), window());
        let _ = one.update(one.set(|look, pixels| look.distance = pixels)(20));
        let _ = one.update(Message::Save);
        let _ = two.update(Message::Changed);
        let _ = two.update(two.set(|look, accent: &str| look.accent = accent.into())(
            "#FF0000",
        ));
        let _ = two.update(Message::Changed);
        assert_eq!(two.look.accent, "#FF0000", "what is not saved yet stays");
        let _ = two.update(Message::Save);
        let _ = one.update(Message::Changed);
        assert_eq!((one.look.distance, &*one.look.accent), (20, "#FF0000"));
        assert_eq!(one.look, two.look);
        std::fs::remove_dir_all(folder).unwrap();
    }

    #[test]
    fn a_broken_color_is_the_default() {
        for accent in ["", "red", "#12"] {
            let look = Look {
                accent: accent.into(),
                ..Look::default()
            };
            assert_eq!(look.color(), Look::default().color(), "{accent}");
        }
        assert_eq!(hex(Look::default().color()), Look::default().accent);
    }
}
