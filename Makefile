.PHONY: test quick-test rapid-test

nightly:
	bash ./nightly.sh

test:
	cargo test
	cargo test --no-default-features

quick-test:
	cargo quick-test
	cargo quick-test --no-default-features

rapid-test:
	cargo rapid-test
	cargo rapid-test --no-default-features