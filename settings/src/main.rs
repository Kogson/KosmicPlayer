// SPDX-License-Identifier: GPL-3.0-only

//! KosmicPlayer's own settings window, for those who do not have Kosmic.

use cosmic::{
    Application, ApplicationExt, Core, Element,
    app::{Settings, Task},
    iced::{Limits, Size, Subscription},
};
use kosmicplayer_settings::{APP_ID, Message, Page};

fn main() -> cosmic::iced::Result {
    let settings = Settings::default()
        .size(Size::new(560.0, 640.0))
        .size_limits(Limits::NONE.min_width(400.0).min_height(300.0));
    cosmic::app::run::<App>(settings, ())
}

struct App {
    core: Core,
    page: Page,
}

impl Application for App {
    type Executor = cosmic::executor::Default;
    type Flags = ();
    type Message = Message;
    const APP_ID: &'static str = APP_ID;

    fn core(&self) -> &Core {
        &self.core
    }

    fn core_mut(&mut self) -> &mut Core {
        &mut self.core
    }

    fn init(core: Core, (): ()) -> (Self, Task<Message>) {
        let page = Page::new();
        let mut app = Self { core, page };
        app.set_header_title("KosmicPlayer".into());
        let title = match app.core.main_window_id() {
            Some(id) => app.set_window_title("KosmicPlayer".into(), id),
            None => Task::none(),
        };
        (app, title)
    }

    fn update(&mut self, message: Message) -> Task<Message> {
        self.page.update(message)
    }

    fn subscription(&self) -> Subscription<Message> {
        self.page.subscription()
    }

    fn on_app_exit(&mut self) -> Option<Message> {
        self.page.close();
        None
    }

    fn header_end(&self) -> Vec<Element<'_, Message>> {
        vec![self.page.header()]
    }

    fn view(&self) -> Element<'_, Message> {
        self.page.view()
    }
}
