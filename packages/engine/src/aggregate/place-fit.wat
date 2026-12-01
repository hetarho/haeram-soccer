;; Iterative player attribution in fitPlaceWeights. All offsets below are in bytes.
;; Memory starts with f64 rows: expected, scale, actual, one counted row per group,
;; one sum per distinct placed row, then the distinct placed rows. u32 group slots follow.
;; The caller writes expected, scale, counted, placed and slots; it reads back scale.
;;
;; Rebuild the embedded JSON string from this directory with wabt 1.0.37:
;; wat2wasm place-fit.wat -o place-fit.wasm
;; node -p 'JSON.stringify(require("fs").readFileSync("place-fit.wasm").toString("base64"))' > place-fit.wasm.json
;; Only the JSON is bundled, so a worker can instantiate it synchronously on its first fit.
(module
  (memory (export "memory") 1)
  (func (export "fit") (param $players i32) (param $groups i32) (param $rowCount i32) (param $iterationLimit i32)
    (local $rowBytes i32) (local $actual i32) (local $sums i32) (local $placed i32) (local $slots i32)
    (local $iteration i32) (local $row i32) (local $group i32) (local $offset i32) (local $start i32) (local $dest i32)
    (local $sum f64) (local $divisor v128) (local $got f64) (local $want f64) (local $converged i32)
    (local.set $rowBytes (i32.shl (local.get $players) (i32.const 3)))
    (local.set $actual (i32.mul (i32.const 2) (local.get $rowBytes)))
    (local.set $sums (i32.mul (local.get $rowBytes) (i32.add (local.get $groups) (i32.const 3))))
    (local.set $placed (i32.add (local.get $sums) (i32.shl (local.get $rowCount) (i32.const 3))))
    (local.set $slots (i32.add (local.get $placed) (i32.mul (local.get $rowCount) (local.get $rowBytes))))
    ;; The iteration limit and non-empty dimensions are checked by the caller.
    (block $end (loop $iter
      (br_if $end (i32.ge_u (local.get $iteration) (local.get $iterationLimit)))
      (memory.fill (local.get $actual) (i32.const 0) (local.get $rowBytes))

      ;; Sum each distinct placed row from left to right, as in the scalar dot product.
      (local.set $row (i32.const 0))
      (loop $row
        (local.set $sum (f64.const 0))
        (local.set $start (i32.add (local.get $placed) (i32.mul (local.get $row) (local.get $rowBytes))))
        (local.set $offset (i32.const 0))
        (loop $dot
          (local.set $sum (f64.add (local.get $sum) (f64.mul
            (f64.load (i32.add (local.get $start) (local.get $offset)))
            (f64.load (i32.add (local.get $rowBytes) (local.get $offset))))))
          (local.set $offset (i32.add (local.get $offset) (i32.const 8)))
          (br_if $dot (i32.lt_u (local.get $offset) (local.get $rowBytes))))
        (f64.store (i32.add (local.get $sums) (i32.shl (local.get $row) (i32.const 3))) (local.get $sum))
        (local.set $row (i32.add (local.get $row) (i32.const 1)))
        (br_if $row (i32.lt_u (local.get $row) (local.get $rowCount))))

      ;; Each group contributes to actual in its original order. Only adjacent players share
      ;; a SIMD instruction. Multiply, divide and add are three strict f64 operations.
      (local.set $group (i32.const 0))
      (loop $group
        (local.set $sum (f64.load (i32.add (local.get $sums) (i32.shl
          (i32.load (i32.add (local.get $slots) (i32.shl (local.get $group) (i32.const 2)))) (i32.const 3)))))
        (if (f64.gt (local.get $sum) (f64.const 0)) (then
          (local.set $divisor (f64x2.splat (local.get $sum)))
          (local.set $start (i32.mul (i32.add (local.get $group) (i32.const 3)) (local.get $rowBytes)))
          (local.set $offset (i32.const 0))
          (block $tail (loop $pair
            (br_if $tail (i32.gt_u (i32.add (local.get $offset) (i32.const 16)) (local.get $rowBytes)))
            (local.set $dest (i32.add (local.get $actual) (local.get $offset)))
            (v128.store (local.get $dest) (f64x2.add (v128.load (local.get $dest)) (f64x2.div (f64x2.mul
              (v128.load (i32.add (local.get $start) (local.get $offset)))
              (v128.load (i32.add (local.get $rowBytes) (local.get $offset)))) (local.get $divisor))))
            (local.set $offset (i32.add (local.get $offset) (i32.const 16)))
            (br $pair)))
          (if (i32.lt_u (local.get $offset) (local.get $rowBytes)) (then
            (local.set $dest (i32.add (local.get $actual) (local.get $offset)))
            (f64.store (local.get $dest) (f64.add (f64.load (local.get $dest)) (f64.div (f64.mul
              (f64.load (i32.add (local.get $start) (local.get $offset)))
              (f64.load (i32.add (local.get $rowBytes) (local.get $offset)))) (local.get $sum))))))))
        (local.set $group (i32.add (local.get $group) (i32.const 1)))
        (br_if $group (i32.lt_u (local.get $group) (local.get $groups))))
      (local.set $offset (i32.const 0))
      ;; Test the same tolerance before adjusting any scale, including on the last iteration.
      (local.set $converged (i32.const 1))
      (block $checked (loop $check
        (local.set $want (f64.load (local.get $offset)))
        (local.set $got (f64.load (i32.add (local.get $actual) (local.get $offset))))
        (if (i32.eqz (f64.le (f64.abs (f64.sub (local.get $got) (local.get $want)))
          (f64.mul (f64.const 1e-10) (f64.max (f64.const 1) (local.get $want)))))
          (then (local.set $converged (i32.const 0)) (br $checked)))
        (local.set $offset (i32.add (local.get $offset) (i32.const 8)))
        (br_if $check (i32.lt_u (local.get $offset) (local.get $rowBytes)))))
      (br_if $end (local.get $converged))
      (local.set $offset (i32.const 0))
      (loop $update
        (local.set $dest (i32.add (local.get $rowBytes) (local.get $offset)))
        (local.set $got (f64.load (i32.add (local.get $actual) (local.get $offset))))
        (f64.store (local.get $dest) (if (result f64) (f64.gt (local.get $got) (f64.const 0))
          (then (f64.div (f64.mul (f64.load (local.get $dest)) (f64.load (local.get $offset))) (local.get $got)))
          (else (f64.const 0))))
        (local.set $offset (i32.add (local.get $offset) (i32.const 8)))
        (br_if $update (i32.lt_u (local.get $offset) (local.get $rowBytes))))
      (local.set $iteration (i32.add (local.get $iteration) (i32.const 1)))
      (br $iter)))))
