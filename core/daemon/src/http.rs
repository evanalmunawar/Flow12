//! Node HTTP Request.

use crate::executor::render;
use crate::model::HttpMethod;
use std::collections::HashMap;
use std::time::Duration;
use ureq::http::Request;
use ureq::Agent;

const TIMEOUT: Duration = Duration::from_secs(30);

/// Output = body respons. Status di luar 2xx dianggap gagal.
/// `{{prev.output}}` berlaku di URL, nilai header, dan body.
pub fn request(
    url: &str,
    method: HttpMethod,
    headers: &HashMap<String, String>,
    body: Option<&str>,
    prev: &str,
) -> Result<String, String> {
    let url = render(url, prev);
    let verb = match method {
        HttpMethod::Get => "GET",
        HttpMethod::Post => "POST",
        HttpMethod::Put => "PUT",
        HttpMethod::Patch => "PATCH",
        HttpMethod::Delete => "DELETE",
    };

    let mut builder = Request::builder().method(verb).uri(&url);
    for (name, value) in headers {
        builder = builder.header(name, render(value, prev));
    }

    let agent: Agent = Agent::config_builder()
        .timeout_global(Some(TIMEOUT))
        .http_status_as_error(false)
        .allow_non_standard_methods(true)
        .build()
        .into();

    let fail = |e: String| format!("{verb} {url} gagal: {e}");
    let response = match body {
        Some(body) => builder
            .body(render(body, prev))
            .map_err(|e| fail(e.to_string()))
            .and_then(|r| agent.run(r).map_err(|e| fail(e.to_string()))),
        None if matches!(method, HttpMethod::Get | HttpMethod::Delete) => builder
            .body(())
            .map_err(|e| fail(e.to_string()))
            .and_then(|r| agent.run(r).map_err(|e| fail(e.to_string()))),
        None => builder
            .body(String::new())
            .map_err(|e| fail(e.to_string()))
            .and_then(|r| agent.run(r).map_err(|e| fail(e.to_string()))),
    };

    let mut response = response?;
    let status = response.status();
    let text = response
        .body_mut()
        .read_to_string()
        .map_err(|e| fail(e.to_string()))?;

    if !status.is_success() {
        return Err(fail(format!("status {status}: {text}")));
    }
    Ok(text)
}
