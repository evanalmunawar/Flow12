//! Node Condition dan Transform: expression JavaScript lewat engine bawaan (boa).
//!
//! Di dalam expression tersedia:
//! - `prev`: output node sebelumnya (string)
//! - `json`: `prev` yang sudah di-parse, atau `null` kalau bukan JSON
//!
//! Data dikirim sebagai variabel, tidak disisipkan ke kode, jadi isinya
//! tidak pernah ikut dijalankan.

use boa_engine::property::Attribute;
use boa_engine::{js_string, Context, JsValue, Source};

/// Batas putaran supaya `while (true)` tidak menggantung workflow.
const LOOP_LIMIT: u64 = 1_000_000;

fn eval(context: &mut Context, code: &str) -> Result<JsValue, String> {
    context
        .eval(Source::from_bytes(code))
        .map_err(|e| format!("JavaScript error: {e}"))
}

fn context_with(prev: &str) -> Result<Context, String> {
    let mut context = Context::default();
    context
        .runtime_limits_mut()
        .set_loop_iteration_limit(LOOP_LIMIT);
    context
        .register_global_property(js_string!("prev"), js_string!(prev), Attribute::all())
        .map_err(|e| e.to_string())?;
    eval(
        &mut context,
        "var json = null; try { json = JSON.parse(prev) } catch (e) {}",
    )?;
    Ok(context)
}

/// Expression harus menghasilkan boolean.
pub fn condition(expression: &str, prev: &str) -> Result<bool, String> {
    let value = eval(&mut context_with(prev)?, expression)?;
    value
        .as_boolean()
        .ok_or_else(|| "expression Condition harus menghasilkan true atau false".to_string())
}

/// String dikembalikan apa adanya; nilai lain diubah jadi JSON.
pub fn transform(expression: &str, prev: &str) -> Result<String, String> {
    let mut context = context_with(prev)?;
    let value = eval(&mut context, expression)?;
    if let Some(text) = value.as_string() {
        return Ok(text.to_std_string_lossy());
    }

    context
        .register_global_property(js_string!("__hasil"), value, Attribute::all())
        .map_err(|e| e.to_string())?;
    eval(&mut context, "JSON.stringify(__hasil)")?
        .as_string()
        .map(|text| text.to_std_string_lossy())
        .ok_or_else(|| "expression Transform tidak menghasilkan nilai".to_string())
}
